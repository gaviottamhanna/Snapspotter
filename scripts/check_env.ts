/**
 * npm run check-env – lists which keys from .env.example are missing in .env.
 * Never prints the values themselves.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

type Key = { name: string; group: string; required: 'app' | 'feature' | 'script' };

const KEYS: Key[] = [
  { name: 'EXPO_PUBLIC_SUPABASE_URL', group: 'Supabase (database, sign-in)', required: 'app' },
  { name: 'EXPO_PUBLIC_SUPABASE_ANON_KEY', group: 'Supabase (database, sign-in)', required: 'app' },
  { name: 'SUPABASE_SERVICE_ROLE_KEY', group: 'Scripts (seed, imports)', required: 'script' },
  { name: 'SUPABASE_DB_URL', group: 'Scripts (backups)', required: 'script' },
  { name: 'GOOGLE_MAPS_IOS_KEY', group: 'Google Maps', required: 'feature' },
  { name: 'GOOGLE_MAPS_ANDROID_KEY', group: 'Google Maps', required: 'feature' },
  { name: 'REVENUECAT_IOS_KEY', group: 'Subscriptions (RevenueCat)', required: 'feature' },
  { name: 'REVENUECAT_ANDROID_KEY', group: 'Subscriptions (RevenueCat)', required: 'feature' },
  { name: 'UNSPLASH_ACCESS_KEY', group: 'Photo import fallbacks', required: 'script' },
  { name: 'PEXELS_API_KEY', group: 'Photo import fallbacks', required: 'script' },
  { name: 'SENTRY_DSN', group: 'Crash reports (Sentry)', required: 'feature' },
  { name: 'POSTHOG_KEY', group: 'Analytics (PostHog)', required: 'feature' },
  { name: 'EAS_PROJECT_ID', group: 'Push notifications and updates (EAS)', required: 'feature' },
  { name: 'SUPPORT_EMAIL', group: 'Help screen', required: 'feature' },
  { name: 'SUPPORT_WHATSAPP', group: 'Help screen', required: 'feature' },
];

/** Older names still accepted. */
const ALIASES: Record<string, string[]> = {
  GOOGLE_MAPS_IOS_KEY: ['GOOGLE_MAPS_IOS_API_KEY'],
  GOOGLE_MAPS_ANDROID_KEY: ['GOOGLE_MAPS_ANDROID_API_KEY'],
  REVENUECAT_IOS_KEY: ['EXPO_PUBLIC_REVENUECAT_IOS_KEY'],
  REVENUECAT_ANDROID_KEY: ['EXPO_PUBLIC_REVENUECAT_ANDROID_KEY'],
};

export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return out;
}

export function missingKeys(env: Record<string, string | undefined>): Key[] {
  return KEYS.filter((k) => ![k.name, ...(ALIASES[k.name] ?? [])].some((n) => env[n]?.trim()));
}

function main() {
  const file = join(process.cwd(), '.env');
  const fromFile = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
  if (!existsSync(file)) console.log('No .env file yet: copy .env.example to .env (see SETUP_KEYS.md).\n');
  const env = { ...fromFile, ...process.env };
  const missing = missingKeys(env);
  const label = { app: 'needed for the real app (else demo data)', feature: 'optional: feature off without it', script: 'only for scripts' };
  for (const k of KEYS) console.log(`${missing.includes(k) ? '✗ missing' : '✓ set    '}  ${k.name.padEnd(32)} ${k.group}`);
  if (!missing.length) return console.log('\nAll keys are set.');
  console.log('\nMissing:');
  for (const k of missing) console.log(`  ${k.name} – ${label[k.required]}`);
  console.log('\nHow to get each key: SETUP_KEYS.md');
  if (missing.some((k) => k.required === 'app')) process.exitCode = 1;
}

if (require.main === module) main();
