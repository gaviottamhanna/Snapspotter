import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { renderPage } from '../../supabase/functions/public-page/render';
import worker, { headOf } from '../server/worker.mjs';

const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const real = globalThis.fetch;
afterEach(() => { globalThis.fetch = real; });

const env = {
  ASSETS: {
    fetch: async (r) => {
      const p = new URL(r.url).pathname;
      if (p === '/_expo/static/a.js') return new Response('js', { headers: { 'Content-Type': 'text/javascript' } });
      return new Response(index, { headers: { 'Content-Type': 'text/html' } }); // Cloudflare answers unknown files with the index page
    },
  },
};
const get = (path) => worker.fetch(new Request(`https://snapspotter.app${path}`), env);
const page = renderPage(
  { kind: 'place', id: 'p1', slug: 'old-port', name: 'Old Port $1 <b>', region: 'Batroun', tags: [], description: 'Sea "wall"', photos: ['https://x.supabase.co/a.jpg'], rating: null, updatedAt: null },
  { base: 'https://snapspotter.app', lang: 'en' },
);

test('a place link gets its own title and photo, still escaped, and stays the web app', async () => {
  globalThis.fetch = async () => new Response(page);
  const res = await get('/place/old-port');
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /<title>Old Port \$1 &lt;b&gt;/);
  assert.match(html, /og:image" content="https:\/\/x\.supabase\.co\/a\.jpg"/);
  assert.match(html, /ld\+json/);
  assert.match(html, /id="root"/);
  assert.equal(html.match(/<title>/g)?.length, 1);
  assert.equal(html.match(/og:title/g)?.length, 1);
});

test('the page still opens when the preview server is down', async () => {
  globalThis.fetch = async () => { throw new Error('down'); };
  const html = await (await get('/place/old-port')).text();
  assert.match(html, /<title>SnapSpotter: find/);
});

test('a hidden page is kept out of Google', async () => {
  globalThis.fetch = async () => new Response('no', { status: 404 });
  assert.match(await (await get('/p/nobody')).text(), /noindex/);
});

test('app screens open from their address; missing files are 404, not a web page', async () => {
  globalThis.fetch = async () => { throw new Error('must not be called'); };
  assert.match(await (await get('/messages/abc')).text(), /id="root"/);
  assert.equal((await get('/_expo/static/gone.js')).status, 404);
  const js = await get('/_expo/static/a.js');
  assert.match(js.headers.get("Cache-Control"), /immutable/);
  assert.equal(js.headers.get('X-Content-Type-Options'), 'nosniff');
});

test('sitemap comes from the public-page function', async () => {
  let asked = '';
  globalThis.fetch = async (u) => { asked = String(u); return new Response('<urlset/>', { headers: { 'Content-Type': 'application/xml' } }); };
  assert.equal(await (await get('/sitemap.xml')).text(), '<urlset/>');
  assert.match(asked, /public-page\/sitemap\.xml$/);
});

test('a page without a title gives no preview', () => assert.equal(headOf('<html><head></head></html>'), null));
