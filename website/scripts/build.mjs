/**
 * Builds the website into website/dist.
 *   npm run build        the real site (needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY)
 *   npm run build:demo   sample data only, to look at the design
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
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

const r = spawnSync(process.execPath, [join(root, 'node_modules/expo/bin/cli'), 'export', '-p', 'web', '--output-dir', 'dist'], { cwd: site, env, stdio: 'inherit' });
if (demo && r.status === 0) cpSync(join(root, 'public/preview'), join(site, 'dist/preview'), { recursive: true });
process.exit(r.status ?? 1);
