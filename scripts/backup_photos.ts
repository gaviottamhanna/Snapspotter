/**
 * Copies every photo from Supabase Storage to a folder on your computer (database backups
 * don't include photos). Run it from time to time, e.g. once a week:
 *
 *   npm run backup:photos                 # → backups/photos-YYYY-MM-DD/<bucket>/<path>
 *   npm run backup:photos -- /Volumes/USB # another folder (an external disk is best)
 *
 * Files already copied in an earlier backup folder are not downloaded again if you give the same
 * folder. ID documents are NOT copied (they are deleted after verification and must stay private).
 * Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

try {
  process.loadEnvFile('.env');
} catch {
  // no .env: use the shell's environment
}

const BUCKETS = ['portfolio', 'places', 'place-photos'];

async function main() {
  const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first (see SETUP_KEYS.md).');
    process.exit(1);
  }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const root = process.argv[2] ?? join('backups', `photos-${new Date().toISOString().slice(0, 10)}`);
  let copied = 0;
  let skipped = 0;

  for (const bucket of BUCKETS) {
    // Walk the folders of the bucket.
    const folders = [''];
    while (folders.length) {
      const folder = folders.pop()!;
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await db.storage.from(bucket).list(folder, { limit: 1000, offset });
        if (error) throw new Error(`${bucket}/${folder}: ${error.message}`);
        for (const item of data ?? []) {
          const path = folder ? `${folder}/${item.name}` : item.name;
          if (!item.id) {
            folders.push(path); // a folder
            continue;
          }
          const target = join(root, bucket, path);
          if (existsSync(target)) {
            skipped++;
            continue;
          }
          const { data: file, error: e } = await db.storage.from(bucket).download(path);
          if (e || !file) {
            console.log(`✗ ${bucket}/${path}: ${e?.message}`);
            continue;
          }
          mkdirSync(dirname(target), { recursive: true });
          writeFileSync(target, Buffer.from(await file.arrayBuffer()));
          copied++;
          if (copied % 50 === 0) console.log(`${copied} photos copied…`);
        }
        if (!data || data.length < 1000) break;
      }
    }
  }
  console.log(`Done: ${copied} photos copied, ${skipped} already there. Folder: ${root}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
