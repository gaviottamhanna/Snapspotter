// Public web pages for snapspotter.app (PLAN.md Section 9). The website host sends these paths here
// (public/_redirects): /p/<slug>, /place/<slug>, /photographer/<id>, /studio/<id>, /claim/<code>,
// /sitemap.xml, /robots.txt and the two /.well-known files for app links.
//
// It reads with the PUBLIC (anon) key, so it shows exactly what a signed-out visitor may see:
// live / published pages only, checked photos only, no WhatsApp or Instagram.
//
// Deploy:  supabase functions deploy public-page --no-verify-jwt
// Secrets (SETUP_KEYS.md 2f): PUBLIC_SITE_URL (https://snapspotter.app), APPLE_TEAM_ID,
//          ANDROID_SHA256 (comma-separated), APP_STORE_URL (once the app is in the App Store).
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  type PageData,
  appleAppSiteAssociation,
  assetLinks,
  pagePath,
  pickLang,
  renderClaim,
  renderHome,
  renderNotFound,
  renderPage,
  robots,
  sitemap,
} from './render.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
const BASE = (Deno.env.get('PUBLIC_SITE_URL') ?? 'https://snapspotter.app').replace(/\/$/, '');
const TEAM_ID = Deno.env.get('APPLE_TEAM_ID') ?? '';
const SHA256 = (Deno.env.get('ANDROID_SHA256') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const APP_STORE_URL = Deno.env.get('APP_STORE_URL') ?? null;

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
const json = (v: unknown) => new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });

async function photosOf(kind: 'photographer' | 'studio', id: string, cover: string | null): Promise<string[]> {
  const { data } = await db.from('portfolio_photos').select('id,url,thumb_url,position').eq('page_kind', kind).eq('page_id', id).eq('published', true).order('position');
  const rows = data ?? [];
  rows.sort((a, b) => (a.id === cover ? -1 : b.id === cover ? 1 : 0));
  return rows.map((r) => r.thumb_url ?? r.url);
}

async function ratingOf(kind: string, id: string) {
  const { data } = await db.from('review_stats').select('average,count').eq('page_kind', kind).eq('page_id', id).maybeSingle();
  return data ? { average: Number(data.average), count: data.count } : null;
}

async function proPage(slug: string): Promise<PageData | null> {
  const ph = (await db.from('photographers').select('*').eq('slug', slug).eq('status', 'published').maybeSingle()).data;
  if (ph)
    return {
      kind: 'photographer', id: ph.id, slug: ph.slug, name: ph.name, region: ph.regions?.[0] ?? null, tags: ph.specialties ?? [],
      description: ph.bio, photos: await photosOf('photographer', ph.id, ph.cover_photo_id), avatar: ph.avatar_url,
      rating: await ratingOf('photographer', ph.id), updatedAt: ph.updated_at ?? null,
    };
  const st = (await db.from('studios').select('*').eq('slug', slug).eq('status', 'published').maybeSingle()).data;
  if (st)
    return {
      kind: 'studio', id: st.id, slug: st.slug, name: st.name, region: st.region, tags: [...(st.equipment ?? []).slice(0, 4)],
      description: st.address, photos: await photosOf('studio', st.id, st.cover_photo_id),
      rating: await ratingOf('studio', st.id), updatedAt: st.updated_at ?? null,
    };
  return null;
}

async function placePage(slug: string): Promise<PageData | null> {
  const p = (await db.from('places_public').select('*').eq('slug', slug).eq('status', 'live').maybeSingle()).data;
  if (!p) return null;
  const { data: photos } = await db.from('place_photos').select('url,thumb_url,is_owner_upload,position').eq('place_id', p.id).order('is_owner_upload', { ascending: false }).order('position');
  return {
    kind: 'place', id: p.id, slug: p.slug, name: p.name, nameAr: p.name_ar, region: p.region, tags: [p.type],
    description: p.description, descriptionAr: p.description_ar, photos: (photos ?? []).map((r) => r.url),
    rating: await ratingOf('place', p.id), updatedAt: null,
  };
}

async function slugFor(kind: 'photographer' | 'studio', id: string): Promise<string | null> {
  const { data } = await db.from(kind === 'photographer' ? 'photographers' : 'studios').select('slug').eq('id', id).eq('status', 'published').maybeSingle();
  return data?.slug ?? null;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  // Called as /public-page/<path> (Supabase) or with the original path in ?path= (from the website host).
  const path = (url.searchParams.get('path') ?? url.pathname.replace(/^\/(functions\/v1\/)?public-page/, '')) || '/';
  const lang = pickLang(req.headers.get('Accept-Language'), url.searchParams.get('lang'));
  const opts = { base: BASE, lang, appStoreUrl: APP_STORE_URL };
  const seg = path.split('/').filter(Boolean).map((s) => decodeURIComponent(s));

  try {
    if (path === '/.well-known/apple-app-site-association') return TEAM_ID ? json(appleAppSiteAssociation(TEAM_ID)) : new Response('Not set up', { status: 404 });
    if (path === '/.well-known/assetlinks.json') return SHA256.length ? json(assetLinks(SHA256)) : new Response('Not set up', { status: 404 });
    if (path === '/robots.txt') return new Response(robots(BASE), { headers: { 'Content-Type': 'text/plain' } });
    if (path === '/sitemap.xml') {
      const [phs, sts, pls] = await Promise.all([
        db.from('photographers').select('slug').eq('status', 'published'),
        db.from('studios').select('slug').eq('status', 'published'),
        db.from('places_public').select('slug').eq('status', 'live'),
      ]);
      const pages = [
        ...(phs.data ?? []).map((r) => ({ kind: 'photographer' as const, slug: r.slug })),
        ...(sts.data ?? []).map((r) => ({ kind: 'studio' as const, slug: r.slug })),
        ...(pls.data ?? []).map((r) => ({ kind: 'place' as const, slug: r.slug })),
      ].filter((p) => p.slug);
      return new Response(sitemap(BASE, pages), { headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'public, max-age=3600' } });
    }
    if (!seg.length) return html(renderHome(opts));
    if (seg[0] === 'claim' && seg[1]) return html(renderClaim(seg[1], opts));
    if (seg[0] === 'p' && seg[1]) {
      const page = await proPage(seg[1].toLowerCase());
      return page ? html(renderPage(page, opts)) : html(renderNotFound(opts), 404);
    }
    if (seg[0] === 'place' && seg[1]) {
      const page = await placePage(seg[1].toLowerCase());
      if (page) return html(renderPage(page, opts));
      // An app link with the place id: send it to the short link.
      const byId = (await db.from('places_public').select('slug').eq('id', seg[1]).eq('status', 'live').maybeSingle()).data;
      return byId?.slug ? Response.redirect(`${BASE}${pagePath({ kind: 'place', slug: byId.slug })}`, 301) : html(renderNotFound(opts), 404);
    }
    if ((seg[0] === 'photographer' || seg[0] === 'studio') && seg[1]) {
      const slug = await slugFor(seg[0], seg[1]);
      return slug ? Response.redirect(`${BASE}/p/${encodeURIComponent(slug)}`, 301) : html(renderNotFound(opts), 404);
    }
    return html(renderNotFound(opts), 404);
  } catch (e) {
    console.error('public-page', path, e instanceof Error ? e.message : e);
    return html(renderNotFound(opts), 500);
  }
});
