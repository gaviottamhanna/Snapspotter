/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingKeys, parseEnv } from '../check_env';

test('check-env reads .env lines and accepts old key names', () => {
  const env = parseEnv('# comment\nEXPO_PUBLIC_SUPABASE_URL="https://x.supabase.co"\nEXPO_PUBLIC_SUPABASE_ANON_KEY=abc\nGOOGLE_MAPS_IOS_API_KEY=k\nSENTRY_DSN=\n');
  const missing = missingKeys(env).map((k) => k.name);
  assert.ok(!missing.includes('EXPO_PUBLIC_SUPABASE_URL'));
  assert.ok(!missing.includes('GOOGLE_MAPS_IOS_KEY'));
  assert.ok(missing.includes('SENTRY_DSN'));
});
