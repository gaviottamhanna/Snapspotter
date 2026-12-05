// Public web pages (PLAN.md Section 9): plain HTML for snapspotter.app/p/<slug> and /place/<slug>,
// readable by Google and shown to people who don't have the app. Kept apart from index.ts
// (database and routing) so it can be tested without Deno.

export const BUNDLE_ID = 'com.gaviotta.snapspotter';
export const APP_SCHEME = 'snapspotter';
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${BUNDLE_ID}`;

export type Lang = 'en' | 'ar';
export type PageKind = 'photographer' | 'studio' | 'place';

export type PageData = {
  kind: PageKind;
  id: string;
  slug: string;
  name: string;
  nameAr?: string | null;
  region?: string | null;
  /** Specialties (photographers), "Studio" or the place type. */
  tags: string[];
  description?: string | null;
  descriptionAr?: string | null;
  photos: string[];
  avatar?: string | null;
  rating?: { average: number; count: number } | null;
  updatedAt?: string | null;
};

const TEXT = {
  en: {
    open: 'Open in the SnapSpotter app',
    get: 'Get the app',
    ios: 'App Store',
    android: 'Google Play',
    reviews: (n: number) => (n === 1 ? '1 review' : `${n} reviews`),
    photographer: 'Photographer',
    studio: 'Photo studio',
    place: 'Photo spot',
    inLebanon: 'in Lebanon',
    lebanon: 'Lebanon',
    contact: 'Contact them on WhatsApp from the app (sign in needed).',
    notFound: 'This page is not available.',
    notFoundText: 'It may have been removed or renamed. Find photo spots, photographers and studios in Lebanon in the SnapSpotter app.',
    claimTitle: 'Claim your SnapSpotter page',
    claimText: 'Open this link on your phone with the SnapSpotter app installed to claim your page.',
    tagline: 'Photo spots, photographers and studios in Lebanon',
  },
  ar: {
    open: 'افتح في تطبيق SnapSpotter',
    get: 'حمّل التطبيق',
    ios: 'App Store',
    android: 'Google Play',
    reviews: (n: number) => `${n} ${n === 1 ? 'تقييم' : 'تقييمات'}`,
    photographer: 'مصوّر',
    studio: 'استوديو تصوير',
    place: 'مكان للتصوير',
    inLebanon: 'في لبنان',
    lebanon: 'لبنان',
    contact: 'تواصل معهم على واتساب من التطبيق (يتطلب تسجيل الدخول).',
    notFound: 'هذه الصفحة غير متوفرة.',
    notFoundText: 'ربما حُذفت أو تغيّر اسمها. اعثر على أماكن التصوير والمصوّرين والاستوديوهات في لبنان في تطبيق SnapSpotter.',
    claimTitle: 'طالب بصفحتك على SnapSpotter',
    claimText: 'افتح هذا الرابط على هاتفك وتطبيق SnapSpotter مثبّت للمطالبة بصفحتك.',
    tagline: 'أماكن التصوير والمصوّرون والاستوديوهات في لبنان',
  },
} as const;

/** Escapes text for HTML (and attributes). Every piece of page data goes through this. */
export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** JSON inside <script>: no way to close the tag early. */
const jsonForScript = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

/** ?lang=ar wins, then the browser's first language. */
export function pickLang(acceptLanguage: string | null, query: string | null): Lang {
  if (query === 'ar' || query === 'en') return query;
  const first = (acceptLanguage ?? '').split(',')[0]?.trim().toLowerCase() ?? '';
  return first.startsWith('ar') ? 'ar' : 'en';
}

const onlyHttps = (u: string | null | undefined) => (u && /^https:\/\//.test(u) ? u : null);

export const pagePath = (d: Pick<PageData, 'kind' | 'slug'>) => (d.kind === 'place' ? `/place/${encodeURIComponent(d.slug)}` : `/p/${encodeURIComponent(d.slug)}`);
export const appLink = (d: Pick<PageData, 'kind' | 'id'>) => `${APP_SCHEME}://${d.kind}/${encodeURIComponent(d.id)}`;

function shell(o: { lang: Lang; title: string; description: string; canonical: string; image?: string | null; jsonLd?: unknown; body: string }) {
  const dir = o.lang === 'ar' ? 'rtl' : 'ltr';
  return `<!DOCTYPE html>
<html lang="${o.lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
<link rel="canonical" href="${esc(o.canonical)}">
<link rel="alternate" hreflang="en" href="${esc(o.canonical)}?lang=en">
<link rel="alternate" hreflang="ar" href="${esc(o.canonical)}?lang=ar">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SnapSpotter">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:url" content="${esc(o.canonical)}">
${o.image ? `<meta property="og:image" content="${esc(o.image)}">\n<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
${o.jsonLd ? `<script type="application/ld+json">${jsonForScript(o.jsonLd)}</script>` : ''}
<style>
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans Arabic",sans-serif;color:#1d1d1f;background:#fff;line-height:1.5}
main{max-width:720px;margin:0 auto;padding:20px}header{display:flex;gap:14px;align-items:center}
.avatar{width:72px;height:72px;border-radius:50%;object-fit:cover;background:#f2f2f2}
h1{font-size:26px;margin:0}.muted{color:#6e6e73}.tags{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.tag{background:#f2f2f2;border-radius:999px;padding:3px 10px;font-size:14px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:16px 0}
.grid img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:6px;background:#f2f2f2;-webkit-user-select:none;user-select:none;pointer-events:none}
.hero{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:12px;background:#f2f2f2;margin:16px 0;pointer-events:none}
.btn{display:block;text-align:center;background:#E8553D;color:#fff;text-decoration:none;font-weight:700;padding:14px;border-radius:12px;margin:10px 0}
.btn.secondary{background:#f2f2f2;color:#1d1d1f}.stores{display:flex;gap:8px}.stores .btn{flex:1}
footer{margin:28px 0 8px;font-size:13px}footer a{color:#6e6e73}
</style>
</head>
<body>
<main>
${o.body}
<footer class="muted"><a href="/">SnapSpotter</a> · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></footer>
</main>
</body>
</html>`;
}

function storeButtons(lang: Lang, appStoreUrl?: string | null) {
  const t = TEXT[lang];
  const ios = onlyHttps(appStoreUrl);
  return `<p class="muted">${esc(t.get)}</p>
<div class="stores">${ios ? `<a class="btn secondary" href="${esc(ios)}">${esc(t.ios)}</a>` : ''}<a class="btn secondary" href="${esc(PLAY_URL)}">${esc(t.android)}</a></div>`;
}

export function renderPage(d: PageData, o: { base: string; lang: Lang; appStoreUrl?: string | null }): string {
  const t = TEXT[o.lang];
  const ar = o.lang === 'ar';
  const name = (ar && d.nameAr) || d.name;
  const description = ((ar && d.descriptionAr) || d.description || '').trim();
  const kindLabel = t[d.kind];
  const canonical = `${o.base}${pagePath(d)}`;
  const photos = d.photos.map(onlyHttps).filter((u): u is string => !!u).slice(0, 9);
  const avatar = onlyHttps(d.avatar);
  const rating = d.rating && d.rating.count > 0 ? d.rating : null;
  const summary = [kindLabel, d.region ? `${d.region}${ar ? '، ' : ', '}${t.lebanon}` : t.inLebanon].join(' · ');
  const metaDescription = (description || `${name} – ${summary}. ${t.tagline}.`).slice(0, 160);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': d.kind === 'place' ? 'TouristAttraction' : 'LocalBusiness',
    name: d.name,
    ...(d.nameAr ? { alternateName: d.nameAr } : {}),
    url: canonical,
    ...(photos[0] || avatar ? { image: photos.slice(0, 3).length ? photos.slice(0, 3) : [avatar] } : {}),
    ...(description ? { description: description.slice(0, 500) } : {}),
    address: { '@type': 'PostalAddress', ...(d.region ? { addressRegion: d.region } : {}), addressCountry: 'LB' },
    ...(rating ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating.average.toFixed(1), reviewCount: rating.count, bestRating: 5 } } : {}),
  };

  const body = `<header>
${d.kind !== 'place' && avatar ? `<img class="avatar" src="${esc(avatar)}" alt="">` : ''}
<div><h1>${esc(name)}</h1><div class="muted">${esc(summary)}</div>
${rating ? `<div>★ ${esc(rating.average.toFixed(1))} · ${esc(t.reviews(rating.count))}</div>` : ''}</div>
</header>
${d.tags.length ? `<div class="tags">${d.tags.map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''}
${d.kind === 'place' && photos[0] ? `<img class="hero" src="${esc(photos[0])}" alt="${esc(name)}" draggable="false" oncontextmenu="return false">` : ''}
${description ? `<p>${esc(description)}</p>` : ''}
<a class="btn" href="${esc(appLink(d))}">${esc(t.open)}</a>
${d.kind !== 'place' ? `<p class="muted">${esc(t.contact)}</p>` : ''}
${(d.kind === 'place' ? photos.slice(1) : photos).length ? `<div class="grid" oncontextmenu="return false">${(d.kind === 'place' ? photos.slice(1) : photos).map((u) => `<img src="${esc(u)}" alt="" loading="lazy" draggable="false">`).join('')}</div>` : ''}
${storeButtons(o.lang, o.appStoreUrl)}`;

  return shell({ lang: o.lang, title: `${name} – ${kindLabel} | SnapSpotter`, description: metaDescription, canonical, image: photos[0] ?? avatar, jsonLd, body });
}

export function renderNotFound(o: { base: string; lang: Lang; appStoreUrl?: string | null }): string {
  const t = TEXT[o.lang];
  return shell({
    lang: o.lang,
    title: `SnapSpotter – ${t.tagline}`,
    description: t.notFoundText,
    canonical: o.base,
    body: `<h1>${esc(t.notFound)}</h1><p>${esc(t.notFoundText)}</p>${storeButtons(o.lang, o.appStoreUrl)}`,
  });
}

/** snapspotter.app itself: what the app is, and where to get it. */
export function renderHome(o: { base: string; lang: Lang; appStoreUrl?: string | null }): string {
  const t = TEXT[o.lang];
  return shell({
    lang: o.lang,
    title: `SnapSpotter – ${t.tagline}`,
    description: t.notFoundText.split('. ').pop() ?? t.tagline,
    canonical: o.base,
    jsonLd: { '@context': 'https://schema.org', '@type': 'MobileApplication', name: 'SnapSpotter', operatingSystem: 'iOS, Android', applicationCategory: 'TravelApplication' },
    body: `<h1>SnapSpotter</h1><p>${esc(t.tagline)}.</p>${storeButtons(o.lang, o.appStoreUrl)}`,
  });
}

/** Invite links (snapspotter.app/claim/<code>): opens the app when installed; otherwise this page. */
export function renderClaim(code: string, o: { base: string; lang: Lang; appStoreUrl?: string | null }): string {
  const t = TEXT[o.lang];
  const safe = code.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
  return shell({
    lang: o.lang,
    title: `${t.claimTitle} | SnapSpotter`,
    description: t.claimText,
    canonical: `${o.base}/claim/${safe}`,
    body: `<h1>${esc(t.claimTitle)}</h1><p>${esc(t.claimText)}</p><a class="btn" href="${esc(`${APP_SCHEME}://claim/${safe}`)}">${esc(t.open)}</a>${storeButtons(o.lang, o.appStoreUrl)}`,
  }).replace('<meta property="og:type"', '<meta name="robots" content="noindex">\n<meta property="og:type"');
}

export function sitemap(base: string, pages: { kind: PageKind; slug: string; updatedAt?: string | null }[]): string {
  const urls = pages
    .map((p) => `<url><loc>${esc(base + pagePath(p))}</loc>${p.updatedAt ? `<lastmod>${esc(p.updatedAt.slice(0, 10))}</lastmod>` : ''}</url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const robots = (base: string) => `User-agent: *\nAllow: /\nDisallow: /claim/\nSitemap: ${base}/sitemap.xml\n`;

/** Paths the app opens itself when installed (iOS universal links / Android app links). */
export const APP_PATHS = ['/p/*', '/place/*', '/photographer/*', '/studio/*', '/claim/*'];

/** iOS: https://snapspotter.app/.well-known/apple-app-site-association (Team ID from Apple Developer → Membership). */
export const appleAppSiteAssociation = (teamId: string) => ({
  applinks: { details: [{ appIDs: [`${teamId}.${BUNDLE_ID}`], components: APP_PATHS.map((p) => ({ '/': p })) }] },
});

/** Android: https://snapspotter.app/.well-known/assetlinks.json (SHA-256 from Play Console → App signing). */
export const assetLinks = (sha256: string[]) => [
  { relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: BUNDLE_ID, sha256_cert_fingerprints: sha256 } },
];
