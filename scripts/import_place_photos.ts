/**
 * Imports real, legally reusable photos of places.
 *
 *   npm run import:photos                        # every place in scripts/place_photo_queries.json
 *   npm run import:photos -- --place v-qadisha --place p4
 *   npm run import:photos -- --force             # also redo places that already have photos
 *   npm run import:photos -- --dry-run           # search only: print what would be imported
 *
 * For each place it searches Wikimedia Commons with the place's search terms and keeps only
 * CC0, CC BY, CC BY-SA and public-domain photos at least 1200px wide, skipping maps, logos,
 * drawings, old scans and photos of people. If Commons gives fewer than 3, it tries Unsplash,
 * then Pexels (when their keys are set). It keeps 3–5 photos per place.
 *
 * Each photo is downloaded, resized to 1600px plus a 400px thumbnail (JPEG) and uploaded to
 * the public "place-photos" bucket: nothing is hotlinked. The result is written to
 * src/data/places_photos.json (used by the app's sample data) and, when Supabase keys are
 * set, to the place_photos table.
 *
 * Needs in .env:
 *   EXPO_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   (upload; without them use --dry-run)
 *   UNSPLASH_ACCESS_KEY, PEXELS_API_KEY                   (optional fallbacks)
 *
 * Unsplash note: Unsplash's API guidelines ask apps to show images from Unsplash's own
 * servers. Storing copies goes against that, so check it fits your use before setting the
 * key (Pexels allows copies). Every Unsplash download is reported to Unsplash as required.
 *
 * Review the result in the app: a search term can match the wrong place.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { Candidate, StoredPhoto, UA, dedupe, politeFetch, searchCommons, searchPexels, searchUnsplash, storageName } from './lib/photoSources';

try {
  process.loadEnvFile('.env');
} catch {
  // no .env: use the shell's environment
}

export const MIN_PHOTOS = 3;
export const MAX_PHOTOS = 5;
const BUCKET = 'place-photos';
const ROOT = join(__dirname, '..');
const QUERIES = join(__dirname, 'place_photo_queries.json');
const OUTPUT = join(ROOT, 'src/data/places_photos.json');

/**
 * excludeIfNameHas: words in file names that showed the wrong place or no place (another
 * country, a bird, a person, a festival crowd), found by checking the results by hand.
 */
type Query = { placeId: string; searchTerms: string[]; excludeIfNameHas?: string[] };

/** "File name.jpg", "File_name.jpg" and "File%20name.jpg" are the same file. */
export const fileKey = (name: string) => {
  let n = name;
  try {
    n = decodeURIComponent(name);
  } catch {
    // not URL-encoded
  }
  return n.replace(/^File:/, '').replace(/ /g, '_').toLowerCase();
};
type Output = Record<string, StoredPhoto[]>;

const args = process.argv.slice(2);
const only = args.flatMap((a, i) => (a === '--place' ? [args[i + 1]] : []));
const force = args.includes('--force');
const dryRun = args.includes('--dry-run');

const supabaseUrl = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
const pexelsKey = process.env.PEXELS_API_KEY;

if (!dryRun && (!supabaseUrl || !serviceKey)) {
  console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (or use --dry-run).');
  process.exit(1);
}
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } }) : null;

/** Search every term on one source, stopping once there are plenty. */
async function searchAll(terms: string[], search: (term: string) => Promise<Candidate[]>, label: string): Promise<Candidate[]> {
  const found: Candidate[] = [];
  for (const term of terms) {
    try {
      found.push(...(await search(term)));
    } catch (e) {
      console.warn(`   ${label} search failed (${term}): ${e instanceof Error ? e.message : e}`);
    }
    // One search a second at most, so the sites don't block us.
    await new Promise((r) => setTimeout(r, 1000));
    if (dedupe(found).length >= MAX_PHOTOS * 2) break;
  }
  return dedupe(found);
}

/** Commons first; Unsplash then Pexels only while there are fewer than 3. */
async function candidatesFor(q: Query): Promise<Candidate[]> {
  const skip = (q.excludeIfNameHas ?? []).map((w) => w.toLowerCase());
  const allowed = (cs: Candidate[]) => cs.filter((c) => !skip.some((w) => fileKey(c.title).includes(w)));
  let picks = allowed(await searchAll(q.searchTerms, (t) => searchCommons(t), 'Commons'));
  // Stock sites search better in English; Arabic terms go to Commons only.
  const latin = q.searchTerms.filter((t) => /[a-z]/i.test(t));
  if (picks.length < MIN_PHOTOS && unsplashKey) {
    picks = dedupe([...picks, ...(await searchAll(latin, (t) => searchUnsplash(t, unsplashKey), 'Unsplash'))]);
  }
  if (picks.length < MIN_PHOTOS && pexelsKey) {
    picks = dedupe([...picks, ...(await searchAll(latin, (t) => searchPexels(t, pexelsKey), 'Pexels'))]);
  }
  return picks;
}

async function download(c: Candidate): Promise<Buffer> {
  const res = await politeFetch(c.downloadUrl, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`download ${res.status}`);
  // Unsplash API rule: report each download.
  if (c.trackUrl && unsplashKey) await fetch(c.trackUrl, { headers: { Authorization: `Client-ID ${unsplashKey}` } }).catch(() => {});
  return Buffer.from(await res.arrayBuffer());
}

async function importOne(placeId: string, c: Candidate, position: number): Promise<StoredPhoto> {
  const original = await download(c);
  // rotate() applies the EXIF orientation; metadata (GPS etc.) is dropped by default.
  const full = await sharp(original).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  const thumb = await sharp(original).rotate().resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 70, mozjpeg: true }).toBuffer();
  const name = await storageName(c.sourceUrl);
  const path = `${placeId}/${name}.jpg`;
  const thumbPath = `${placeId}/${name}_thumb.jpg`;
  const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' };
  for (const [p, body] of [[path, full.data], [thumbPath, thumb]] as const) {
    const { error } = await db!.storage.from(BUCKET).upload(p, body, opts);
    if (error) throw error;
  }
  const publicUrl = (p: string) => db!.storage.from(BUCKET).getPublicUrl(p).data.publicUrl;
  const photo: StoredPhoto = {
    url: publicUrl(path),
    thumbUrl: publicUrl(thumbPath),
    width: full.info.width,
    height: full.info.height,
    author: c.author.slice(0, 200),
    license: c.license,
    licenseUrl: c.licenseUrl,
    sourceUrl: c.sourceUrl,
    source: c.source,
  };
  // The places table may not hold every sample place yet; the JSON file is the fallback.
  const { error } = await db!.from('place_photos').upsert(
    {
      place_id: placeId,
      url: photo.url,
      thumb_url: photo.thumbUrl,
      storage_path: `${BUCKET}/${path}`,
      width: photo.width,
      height: photo.height,
      author: photo.author,
      license: photo.license,
      license_url: photo.licenseUrl,
      source_url: photo.sourceUrl,
      source: photo.source,
      uploaded_by: null,
      is_owner_upload: false,
      position,
    },
    { onConflict: 'place_id,source_url' },
  );
  if (error && !/foreign key|violates/i.test(error.message)) throw error;
  if (error) console.warn(`   not saved in place_photos (${placeId} is not in the places table yet)`);
  return photo;
}

async function main() {
  const queries: Query[] = JSON.parse(readFileSync(QUERIES, 'utf8'));
  const output: Output = existsSync(OUTPUT) ? JSON.parse(readFileSync(OUTPUT, 'utf8')) : {};
  const report: [string, number][] = [];

  for (const q of queries) {
    if (only.length && !only.includes(q.placeId)) continue;
    const have = output[q.placeId] ?? [];
    if (have.length && !force) {
      console.log(`✓ ${q.placeId}: already has ${have.length} photos (use --force to redo)`);
      report.push([q.placeId, have.length]);
      continue;
    }
    const picks = (await candidatesFor(q)).slice(0, MAX_PHOTOS);
    console.log(`→ ${q.placeId}: ${picks.length} found`);
    const photos: StoredPhoto[] = [];
    for (const c of picks) {
      console.log(`   ${c.source} · ${c.license} · ${c.author} · ${c.sourceUrl}`);
      if (dryRun) continue;
      // Two seconds between downloads, so Wikimedia doesn't refuse us.
      await new Promise((r) => setTimeout(r, 2000));
      try {
        photos.push(await importOne(q.placeId, c, 100 + photos.length));
      } catch (e) {
        console.warn(`   skipped: ${e instanceof Error ? e.message : e}`);
      }
    }
    if (!dryRun) {
      output[q.placeId] = photos;
      // Save after every place so an interrupted run keeps its work.
      writeFileSync(OUTPUT, JSON.stringify(output, null, 2) + '\n');
    }
    report.push([q.placeId, dryRun ? picks.length : photos.length]);
  }

  console.log('\nPlace → photos');
  for (const [id, n] of report) console.log(`  ${id.padEnd(14)} ${n}`);
  const few = report.filter(([, n]) => n < MIN_PHOTOS).map(([id]) => id);
  console.log(few.length ? `\nFewer than ${MIN_PHOTOS} photos: ${few.join(', ')}. Add search terms in scripts/place_photo_queries.json.` : `\nEvery place has at least ${MIN_PHOTOS} photos.`);
  if (dryRun) console.log('Dry run: nothing downloaded or uploaded.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
