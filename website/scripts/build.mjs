/**
 * Builds the website into website/dist.
 *   npm run build        the real site (needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY)
 *   npm run build:demo   sample data only, to look at the design
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRoutes } from './routes.mjs';

const site = dirname(dirname(fileURLToPath(import.meta.url)));
const root = dirname(site);
const demo = process.argv.includes('--demo');
const env = { ...process.env, CI: '1', EXPO_OFFLINE: '1', EXPO_NO_TELEMETRY: '1' };
// Only the two public settings are read from the app's .env; no secret key ever reaches the website.
const PUBLIC_KEYS = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'];
if (!demo && existsSync(join(root, '.env'))) {
  for (const line of readFileSync(join(root, '.env'), 'utf8').split('\n')) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && PUBLIC_KEYS.includes(m[1])) env[m[1]] ??= m[2].replace(/^["']|["']$/g, '');
  }
}
for (const k of PUBLIC_KEYS) {
  if (demo) env[k] = '';
  else if (!env[k]) {
    // Without them the site would silently show sample places and pretend log-ins.
    console.error(`${k} is missing. For a design preview use: npm run build:demo`);
    process.exit(1);
  }
}

makeRoutes();
const vendor = join(site, 'public/vendor/maplibre');
mkdirSync(vendor, { recursive: true });
for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) cpSync(join(site, 'node_modules/maplibre-gl/dist', f), join(vendor, f));

// Home page: its typeface (Latin + Arabic) and the owner's own category pictures.
const home = join(site, 'public/vendor/home');
mkdirSync(home, { recursive: true });
for (const f of ['latin', 'arabic']) cpSync(join(site, `node_modules/@fontsource-variable/kufam/files/kufam-${f}-wght-normal.woff2`), join(home, `kufam-${f}.woff2`));
cpSync(join(root, 'assets/categories'), join(home, 'categories'), { recursive: true });

const outAt = process.argv.indexOf('--out');
const out = outAt > 0 ? process.argv[outAt + 1] : 'dist';
const r = spawnSync(process.execPath, [join(root, 'node_modules/expo/bin/cli'), 'export', '-p', 'web', '--output-dir', out], { cwd: site, env, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status ?? 1);

const dist = join(site, out);
for (const f of ['privacy.html', 'terms.html']) cpSync(join(root, 'public', f), join(dist, f));
cpSync(join(root, 'assets/icon.png'), join(dist, 'icon.png'));
if (demo) cpSync(join(root, 'public/preview'), join(dist, 'preview'), { recursive: true });
else {
  const url = env.EXPO_PUBLIC_SUPABASE_URL.replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) throw new Error('EXPO_PUBLIC_SUPABASE_URL looks wrong');
  // Last check before anything can go online: a key that opens the whole database must never be in the files.
  const key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const role = key.startsWith('eyJ') ? JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role : key.startsWith('sb_secret_') ? 'secret' : 'anon';
  if (role !== 'anon') {
    rmSync(dist, { recursive: true, force: true });
    throw new Error('EXPO_PUBLIC_SUPABASE_ANON_KEY is a secret key. Use the public (anon / publishable) key.');
  }
  writeFileSync(join(dist, '_worker.js'), readFileSync(join(site, 'server/worker.mjs'), 'utf8').replace('__SUPABASE_URL__', url));
  writeFileSync(join(dist, '.assetsignore'), '_worker.js\nmetadata.json\n'); // the server file itself is not a page
}
console.log(`Website ready in website/${out}${demo ? ' (sample data, not for publishing)' : ''}`);
