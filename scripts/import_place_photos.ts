/**
 * Imports real, reusable photos of public places into Supabase.
 *
 *   npm run import:photos                     # every public place
 *   npm run import:photos -- --place v-qadisha --place p4
 *   npm run import:photos -- --dry-run        # show what would be imported
 *   npm run import:photos -- --with-unsplash  # also search Unsplash (see below)
 *
 * For each public place with fewer than 6 imported photos, it searches Wikimedia Commons
 * (CC0, public domain, CC BY, CC BY-SA only) and Pexels with English and Arabic terms
 * (scripts/place_photo_terms.ts), resizes each photo to 1600px plus a 400px thumbnail,
 * uploads both to the "places" storage bucket and saves author, licence and source page
 * in place_photos. Nothing is hotlinked. Safe to run again: photos already imported are
 * skipped, and places that have enough are left alone. Photos uploaded by owners and pros
 * always show before imported ones.
 *
 * Needs in .env: EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, PEXELS_API_KEY
 * (optional), UNSPLASH_ACCESS_KEY (only with --with-unsplash).
 *
 * Unsplash: its API guidelines ask apps to show photos from Unsplash's own servers, which
 * conflicts with storing copies, so it is off unless you pass --with-unsplash after
 * checking that your use fits their terms.
 *
 * Review the result in the admin screen: search terms can match the wrong place.
 */
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { PLACE_PHOTO_TERMS } from './place_photo_terms';
import { Candidate, UA, dedupe, searchCommons, searchPexels, searchUnsplash, storageName } from './lib/photoSources';

try {
  process.loadEnvFile('.env');
} catch {
  // no .env: use the shell's environment
}

const MIN_PHOTOS = 3;
const MAX_PHOTOS = 6;
const BUCKET = 'places';

const args = process.argv.slice(2);
const only = args.flatMap((a, i) => (a === '--place' ? [args[i + 1]] : []));
const dryRun = args.includes('--dry-run');
const withUnsplash = args.includes('--with-unsplash');

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.');
  process.exit(1);
}
const pexelsKey = process.env.PEXELS_API_KEY;
const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
if (withUnsplash && !unsplashKey) {
  console.error('--with-unsplash needs UNSPLASH_ACCESS_KEY.');
  process.exit(1);
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

type PlaceRow = { id: string; name: string; region: string; access: string; owner_id: string | null };

async function candidatesFor(place: PlaceRow): Promise<Candidate[]> {
  const terms = PLACE_PHOTO_TERMS[place.id] ?? { en: [`${place.name} ${place.region} Lebanon`], ar: [] };
  const found: Candidate[] = [];
  for (const term of [...terms.en, ...terms.ar]) {
    const searches: Promise<Candidate[]>[] = [searchCommons(term)];
    if (pexelsKey && /[a-z]/i.test(term)) searches.push(searchPexels(term, pexelsKey));
    if (withUnsplash && unsplashKey && /[a-z]/i.test(term)) searches.push(searchUnsplash(term, unsplashKey));
    for (const r of await Promise.allSettled(searches)) {
      if (r.status === 'fulfilled') found.push(...r.value);
      else console.warn(`  search failed (${term}): ${r.reason}`);
    }
    if (found.length >= MAX_PHOTOS * 3) break;
  }
  return found;
}

async function download(c: Candidate): Promise<Buffer> {
  const res = await fetch(c.downloadUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`download ${res.status}`);
  if (c.trackUrl && unsplashKey) void fetch(c.trackUrl, { headers: { Authorization: `Client-ID ${unsplashKey}` } }).catch(() => {});
  return Buffer.from(await res.arrayBuffer());
}

async function importOne(place: PlaceRow, c: Candidate, position: number) {
  const original = await download(c);
  // rotate() applies the EXIF orientation; metadata (GPS etc.) is dropped by default.
  const [full, thumb] = await Promise.all([
    sharp(original).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer(),
    sharp(original).rotate().resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 70, mozjpeg: true }).toBuffer(),
  ]);
  const name = await storageName(c.sourceUrl);
  const path = `imports/${place.id}/${name}.jpg`;
  const thumbPath = `imports/${place.id}/${name}_thumb.jpg`;
  const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' };
  for (const [p, body] of [[path, full], [thumbPath, thumb]] as const) {
    const { error } = await db.storage.from(BUCKET).upload(p, body, opts);
    if (error) throw error;
  }
  const publicUrl = (p: string) => db.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
  const { error } = await db.from('place_photos').upsert(
    {
      place_id: place.id,
      url: publicUrl(path),
      thumb_url: publicUrl(thumbPath),
      storage_path: path,
      author: c.author.slice(0, 200),
      license: c.license,
      source_url: c.sourceUrl,
      uploaded_by: null,
      is_owner_upload: false,
      position,
    },
    { onConflict: 'place_id,source_url' },
  );
  if (error) throw error;
}

async function main() {
  // Only public places that nobody owns: private rentals use their owner's own photos.
  let q = db.from('places').select('id,name,region,access,owner_id').is('owner_id', null).neq('access', 'private');
  if (only.length) q = q.in('id', only);
  const { data: places, error } = await q;
  if (error) throw error;

  let added = 0;
  for (const place of (places ?? []) as PlaceRow[]) {
    const { data: existing } = await db.from('place_photos').select('source_url,is_owner_upload').eq('place_id', place.id);
    // Sample placeholders (no source) do not count; they are removed once real photos exist.
    const imported = (existing ?? []).filter((p) => !p.is_owner_upload && p.source_url);
    const need = MAX_PHOTOS - imported.length;
    if (need <= 0) {
      console.log(`✓ ${place.name}: already has ${imported.length} photos`);
      continue;
    }
    const known = new Set((existing ?? []).map((p) => p.source_url).filter(Boolean) as string[]);
    const picks = dedupe(await candidatesFor(place), known).slice(0, need);
    console.log(`→ ${place.name}: ${imported.length} imported, adding ${picks.length}`);
    let n = imported.length;
    for (const c of picks) {
      console.log(`   ${c.source} · ${c.license} · ${c.author} · ${c.sourceUrl}`);
      if (dryRun) continue;
      try {
        await importOne(place, c, 100 + n);
        n += 1;
        added += 1;
      } catch (e) {
        console.warn(`   skipped: ${e instanceof Error ? e.message : e}`);
      }
    }
    if (!dryRun && n > 0) {
      await db.from('place_photos').delete().eq('place_id', place.id).eq('is_owner_upload', false).is('source_url', null);
    }
    if (!dryRun && n < MIN_PHOTOS) console.warn(`   only ${n} photos: add search terms for ${place.id} in scripts/place_photo_terms.ts`);
  }
  console.log(dryRun ? 'Dry run: nothing uploaded.' : `Done: ${added} photos added.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
