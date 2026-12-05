import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  appleAppSiteAssociation,
  assetLinks,
  esc,
  pickLang,
  renderClaim,
  renderPage,
  robots,
  sitemap,
  type PageData,
} from '../../supabase/functions/public-page/render';

const base = 'https://snapspotter.app';
const rami: PageData = {
  kind: 'photographer',
  id: 'ph-1',
  slug: 'rami-haddad',
  name: 'Rami Haddad',
  region: 'Beirut',
  tags: ['Wedding', 'Portrait'],
  description: 'Weddings and portraits across Lebanon.',
  photos: ['https://x.supabase.co/a_thumb.jpg', 'https://x.supabase.co/b_thumb.jpg'],
  avatar: 'https://x.supabase.co/me.jpg',
  rating: { average: 4.8, count: 12 },
};

test('a photographer page has the name, photos, rating, app button and Google data', () => {
  const page = renderPage(rami, { base, lang: 'en' });
  assert.match(page, /<title>Rami Haddad – Photographer \| SnapSpotter<\/title>/);
  assert.match(page, /<link rel="canonical" href="https:\/\/snapspotter.app\/p\/rami-haddad">/);
  assert.match(page, /href="snapspotter:\/\/photographer\/ph-1"/);
  assert.match(page, /★ 4.8 · 12 reviews/);
  assert.match(page, /og:image" content="https:\/\/x.supabase.co\/a_thumb.jpg"/);
  const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(page)![1]);
  assert.equal(ld['@type'], 'LocalBusiness');
  assert.equal(ld.aggregateRating.ratingValue, '4.8');
  assert.equal(ld.address.addressCountry, 'LB');
  assert.doesNotMatch(page, /wa\.me|api\.whatsapp|instagram\.com|\+961/i); // no contact details
});

test('user text cannot add HTML or scripts', () => {
  const evil = { ...rami, name: '<script>alert(1)</script>', description: '"><img src=x onerror=alert(1)>', tags: ['</script><b>'] };
  const page = renderPage(evil, { base, lang: 'en' });
  assert.doesNotMatch(page, /<script>alert/);
  assert.doesNotMatch(page, /<img src=x/);
  assert.match(page, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  // JSON-LD keeps the text but can't close its script tag.
  assert.equal((page.match(/<\/script>/g) ?? []).length, 1);
  // Only https photos are used.
  const bad = renderPage({ ...rami, photos: ['javascript:alert(1)', 'http://plain.example/a.jpg'], avatar: 'data:x' }, { base, lang: 'en' });
  assert.doesNotMatch(bad, /javascript:|http:\/\/plain|data:x/);
  assert.equal(esc(`a&b<'"`), 'a&amp;b&lt;&#39;&quot;');
});

test('Arabic pages use the Arabic name and right-to-left', () => {
  const place: PageData = { kind: 'place', id: 'p1', slug: 'batroun-old-port', name: 'Batroun Old Port', nameAr: 'مرفأ البترون', region: 'Batroun', tags: ['Beach'], description: 'Boats', descriptionAr: 'قوارب', photos: ['https://x/1.jpg'] };
  const page = renderPage(place, { base, lang: 'ar' });
  assert.match(page, /<html lang="ar" dir="rtl">/);
  assert.match(page, /<h1>مرفأ البترون<\/h1>/);
  assert.match(page, /canonical" href="https:\/\/snapspotter.app\/place\/batroun-old-port"/);
  assert.match(page, /"@type":"TouristAttraction"/);
  assert.equal(pickLang('ar-LB,ar;q=0.9,en;q=0.8', null), 'ar');
  assert.equal(pickLang('en-US', null), 'en');
  assert.equal(pickLang('ar', 'en'), 'en');
});

test('claim page, sitemap, robots and app-link files', () => {
  const claim = renderClaim('abc123"><x', { base, lang: 'en' });
  assert.match(claim, /href="snapspotter:\/\/claim\/abc123x"/);
  assert.match(claim, /noindex/);
  const map = sitemap(base, [{ kind: 'photographer', slug: 'rami-haddad' }, { kind: 'place', slug: 'batroun-old-port', updatedAt: '2026-12-05T10:00:00Z' }]);
  assert.match(map, /<loc>https:\/\/snapspotter.app\/p\/rami-haddad<\/loc>/);
  assert.match(map, /<lastmod>2026-12-05<\/lastmod>/);
  assert.match(robots(base), /Sitemap: https:\/\/snapspotter.app\/sitemap.xml/);
  assert.deepEqual(appleAppSiteAssociation('TEAM123').applinks.details[0].appIDs, ['TEAM123.com.gaviotta.snapspotter']);
  assert.equal(assetLinks(['AA:BB'])[0].target.package_name, 'com.gaviotta.snapspotter');
});

test('website rules send public paths to the function', async () => {
  const { redirectsFile } = await import('../site_redirects');
  const file = redirectsFile('https://abcd1234.supabase.co/');
  assert.match(file, /^\/p\/\*\s+https:\/\/abcd1234.supabase.co\/functions\/v1\/public-page\/p\/:splat {2}200$/m);
  assert.match(file, /^\/\.well-known\/assetlinks\.json\s+https:\/\/abcd1234.supabase.co\/functions\/v1\/public-page\/\.well-known\/assetlinks\.json {2}200$/m);
  assert.throws(() => redirectsFile('https://evil.example'));
});

test('home page', async () => {
  const { renderHome } = await import('../../supabase/functions/public-page/render');
  const page = renderHome({ base, lang: 'en', appStoreUrl: 'https://apps.apple.com/app/id1' });
  assert.match(page, /<h1>SnapSpotter<\/h1>/);
  assert.match(page, /href="https:\/\/apps.apple.com\/app\/id1"/);
  assert.match(page, /play.google.com\/store\/apps\/details\?id=com.gaviotta.snapspotter/);
});
