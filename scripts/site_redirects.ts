/**
 * Writes public/_redirects for the snapspotter.app website (Netlify): the public page paths are
 * served by the Supabase Edge Function "public-page"; everything else (privacy.html, terms.html)
 * is a plain file from public/. Run after setting EXPO_PUBLIC_SUPABASE_URL in .env:
 *   npm run site:redirects
 * (SETUP_KEYS.md 2f).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from './check_env';

const PATHS = ['/p/*', '/place/*', '/photographer/*', '/studio/*', '/claim/*'];
const FILES = ['/sitemap.xml', '/robots.txt', '/.well-known/apple-app-site-association', '/.well-known/assetlinks.json'];

/** Netlify rules: status 200 = shown from the function under the same address (not a redirect). */
export function redirectsFile(supabaseUrl: string): string {
  const url = supabaseUrl.trim().replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw new Error(`EXPO_PUBLIC_SUPABASE_URL looks wrong: "${supabaseUrl}"`);
  const fn = `${url}/functions/v1/public-page`;
  const lines = [
    '# Made by `npm run site:redirects` (SETUP_KEYS.md 2f). Public pages come from the public-page function.',
    ...PATHS.map((p) => `${p.padEnd(18)} ${fn}${p.replace('*', ':splat')}  200`),
    ...FILES.map((p) => `${p.padEnd(18)} ${fn}${p}  200`),
    `/                  ${fn}/  200`,
  ];
  return lines.join('\n') + '\n';
}

function main() {
  const file = join(process.cwd(), '.env');
  const env = { ...(existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}), ...process.env };
  const url = env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  if (!url) {
    console.error('Set EXPO_PUBLIC_SUPABASE_URL in .env first (SETUP_KEYS.md 2).');
    process.exit(1);
  }
  writeFileSync(join(process.cwd(), 'public', '_redirects'), redirectsFile(url));
  console.log('Wrote public/_redirects. Upload the public/ folder to Netlify (SETUP_KEYS.md 2f).');
}

if (process.argv[1]?.endsWith('site_redirects.ts')) main();
