/**
 * Runs on Cloudflare Workers in front of the website's files (copied to dist/_worker.js by the build).
 * - Every address opens the web app.
 * - /p/<name> and /place/<name> also get the title, text and photo that Google, WhatsApp and
 *   Instagram show. They come from the app's existing public-page function, which only gives out what
 *   a signed-out visitor may see. It is only read here.
 */
const SUPABASE = '__SUPABASE_URL__';
const FUNCTION = `${SUPABASE}/functions/v1/public-page`;
const PASS = new Set(['/sitemap.xml', '/robots.txt', '/.well-known/apple-app-site-association', '/.well-known/assetlinks.json']);

const SAFE = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(self), microphone=()',
};

/** The parts of the public page's <head> that search engines and chat apps read. */
export function headOf(html) {
  const head = html.slice(0, Math.max(0, html.indexOf('</head>')));
  const tags = head.match(/<title>[^<]*<\/title>|<meta (?:name="(?:description|robots|twitter:[a-z]+)"|property="og:[a-z_:]+")[^>]*>|<link rel="(?:canonical|alternate)"[^>]*>|<script type="application\/ld\+json">[\s\S]*?<\/script>/g);
  return tags?.some((t) => t.startsWith('<title>')) ? tags.join('\n') : null;
}

/** Swaps the site's general title and texts for the page's own. */
export function withHead(index, tags) {
  // A function, so "$" in a name or price is kept as it is.
  return index.replace(/<!--page-->[\s\S]*?<!--\/page-->/, () => tags);
}

const ask = (path, request) =>
  fetch(FUNCTION + path, {
    headers: { 'Accept-Language': request.headers.get('Accept-Language') ?? '' },
    redirect: 'manual',
    signal: AbortSignal.timeout(4000),
  });

async function app(request, env, tags) {
  const res = await env.ASSETS.fetch(new Request(new URL('/', request.url), { headers: request.headers.get('If-None-Match') && !tags ? { 'If-None-Match': request.headers.get('If-None-Match') } : {} }));
  if (!tags) return finish(res, 'no-cache');
  return finish(new Response(withHead(await res.text(), tags), { headers: { 'Content-Type': 'text/html; charset=utf-8', Vary: 'Accept-Language' } }), 'private, no-cache');
}

function finish(res, cache) {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SAFE)) out.headers.set(k, v);
  if (cache) out.headers.set('Cache-Control', cache);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Not allowed', { status: 405 });

    if (PASS.has(path)) {
      try {
        const res = await ask(path, request);
        return new Response(res.body, { status: res.status, headers: { 'Content-Type': res.headers.get('Content-Type') ?? 'text/plain', 'Cache-Control': 'public, max-age=3600' } });
      } catch {
        return new Response('Try again later', { status: 503 });
      }
    }

    if (/^\/(p|place)\/[^/]+$/.test(path) && path !== '/place/add-photo') {
      try {
        const lang = url.searchParams.get('lang');
        const res = await ask(path + (lang === 'ar' || lang === 'en' ? `?lang=${lang}` : ''), request);
        if (res.ok) return app(request, env, headOf(await res.text()));
        // A page that is hidden or gone still opens the app (its owner may look at it), but is not for Google.
        if (res.status === 404) return app(request, env, '<title>SnapSpotter</title>\n<meta name="robots" content="noindex">');
      } catch {
        // No preview is better than no page.
      }
      return app(request, env);
    }

    // Files have an ending (.js, .png); everything else is a screen of the app.
    if (/\.[a-z0-9]+$/i.test(path)) {
      const res = await env.ASSETS.fetch(request);
      const missing = res.status === 404 || (/text\/html/.test(res.headers.get('Content-Type') ?? '') && !/\.html$/.test(path));
      if (missing) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
      return finish(res, res.status >= 300 && res.status !== 304 ? 'no-store' : path.startsWith('/_expo/static/') || path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : null);
    }
    if (path === '/privacy' || path === '/terms') return finish(await env.ASSETS.fetch(request));
    return app(request, env);
  },
};
