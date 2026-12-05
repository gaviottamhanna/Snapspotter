/**
 * Uploads your own photos from a folder on your computer and attaches them to pages and places.
 * Step-by-step guide: PHOTOS.md.
 *
 *   npm run import:my-photos                       # everything in ./photos
 *   npm run import:my-photos -- --dir ~/Desktop/snapspotter-photos
 *   npm run import:my-photos -- --dry-run          # only show what would happen
 *   npm run import:my-photos -- --author "Gaviotta"
 *
 * Folder names decide where photos go:
 *   photos/gaviotta/            → the photographer page named "Gaviotta" (portfolio)
 *   photos/gaviotta-studios/    → the studio page named "Gaviotta Studios" (studio photos)
 *   photos/places/rashaya/      → the place whose id or name matches "rashaya"
 * Inside a page folder:
 *   avatar.jpg  → profile photo (photographers)
 *   cover.jpg   → cover photo (shown first)
 *   other files → gallery, in file-name order (name them 01.jpg, 02.jpg… to choose the order)
 *
 * Each photo is resized to 1600px plus a 400px thumbnail (JPEG, location data removed), uploaded
 * to Supabase Storage, and credited to you ("© <author>"). Safe to run again: photos already
 * uploaded (same file content) are skipped.
 *
 * Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, join, resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

try {
  process.loadEnvFile('.env');
} catch {
  // no .env: use the shell's environment
}

const IMAGE = /\.(jpe?g|png|webp|heic|heif)$/i;

export const slug = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, '-')
    .replace(/^-+|-+$/g, '');

type Named = { id: string; name: string; region?: string };

/** Finds the page or place a folder name refers to; null if none or more than one match. */
export function matchFolder<T extends Named>(folder: string, items: T[]): T | null | 'ambiguous' {
  const f = slug(folder);
  const tries: ((x: T) => boolean)[] = [
    (x) => x.id.toLowerCase() === folder.toLowerCase(),
    (x) => slug(x.name) === f,
    (x) => slug(x.name).startsWith(f + '-') || slug(x.name.split(':')[0]) === f,
    (x) => !!x.region && slug(x.region) === f,
  ];
  for (const t of tries) {
    const hits = items.filter(t);
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) return 'ambiguous';
  }
  return null;
}

/** Gallery files in name order; avatar and cover picked out. */
export function sortFiles(files: string[]) {
  const imgs = files.filter((f) => IMAGE.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const isNamed = (f: string, n: string) => basename(f, extname(f)).toLowerCase() === n;
  return {
    avatar: imgs.find((f) => isNamed(f, 'avatar')),
    cover: imgs.find((f) => isNamed(f, 'cover')),
    gallery: imgs.filter((f) => !isNamed(f, 'avatar') && !isNamed(f, 'cover')),
  };
}

function main() {
  const args = process.argv.slice(2);
  const arg = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const dir = resolve((arg('--dir') ?? 'photos').replace(/^~(?=$|\/)/, homedir()));
  const dryRun = args.includes('--dry-run');
  const author = arg('--author') ?? process.env.PHOTO_AUTHOR ?? 'Gaviotta';
  const license = `© ${author}, all rights reserved`;

  const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first (see SETUP_KEYS.md).');
    process.exit(1);
  }
  if (!existsSync(dir)) {
    console.error(`Folder not found: ${dir}\nCreate it and add your photos (see PHOTOS.md).`);
    process.exit(1);
  }
  const db = createClient(url, key, { auth: { persistSession: false } });

  const resize = async (file: string) => {
    const input = readFileSync(file);
    const [full, thumb] = await Promise.all([
      sharp(input).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
      sharp(input).rotate().resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toBuffer(),
    ]);
    return { full, thumb, hash: createHash('sha1').update(input).digest('hex').slice(0, 16) };
  };

  const upload = async (bucket: string, path: string, full: Buffer, thumb: Buffer) => {
    const thumbPath = path.replace(/\.jpg$/, '_thumb.jpg');
    const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' };
    for (const [p, body] of [[path, full], [thumbPath, thumb]] as const) {
      const { error } = await db.storage.from(bucket).upload(p, body, opts);
      if (error) throw error;
    }
    const pub = (p: string) => db.storage.from(bucket).getPublicUrl(p).data.publicUrl;
    return { url: pub(path), thumbUrl: pub(thumbPath) };
  };

  const report: string[] = [];

  async function importPage(kind: 'photographer' | 'studio', page: { id: string; name: string; owner_id: string }, folder: string) {
    const files = sortFiles(readdirSync(folder).map((f) => join(folder, f)));
    const { data: existing } = await db.from('portfolio_photos').select('id,storage_path,position').eq('page_kind', kind).eq('page_id', page.id);
    const have = new Set((existing ?? []).map((r) => r.storage_path));
    let position = Math.max(0, ...(existing ?? []).map((r) => r.position + 1));
    let added = 0;
    let coverId: string | null = null;
    const ordered = [...(files.cover ? [files.cover] : []), ...files.gallery];
    for (const file of ordered) {
      const { full, thumb, hash } = await resize(file);
      const path = `${page.owner_id}/own-${hash}.jpg`;
      const found = existing?.find((r) => r.storage_path === path);
      if (have.has(path)) {
        if (file === files.cover && found) coverId = found.id;
        continue;
      }
      console.log(`  + ${basename(file)}`);
      if (dryRun) continue;
      const up = await upload('portfolio', path, full, thumb);
      const row = { page_kind: kind, page_id: page.id, owner_id: page.owner_id, url: up.url, thumb_url: up.thumbUrl, storage_path: path, position: position++ };
      let res = await db.from('portfolio_photos').insert({ ...row, published: true }).select('id').single();
      if (res.error?.message.includes('PHOTO_LIMIT')) {
        console.log('    saved as a draft (the Basic plan publishes up to 5 photos)');
        res = await db.from('portfolio_photos').insert({ ...row, published: false }).select('id').single();
      }
      if (res.error) throw res.error;
      if (file === files.cover) coverId = res.data.id;
      added++;
    }
    if (!dryRun && coverId) await db.from(kind === 'photographer' ? 'photographers' : 'studios').update({ cover_photo_id: coverId }).eq('id', page.id);
    if (files.avatar && kind === 'photographer') {
      console.log(`  + ${basename(files.avatar)} (profile photo)`);
      if (!dryRun) {
        const { full, thumb, hash } = await resize(files.avatar);
        const up = await upload('portfolio', `${page.owner_id}/avatar-${hash}.jpg`, full, thumb);
        await db.from('photographers').update({ avatar_url: up.url }).eq('id', page.id);
      }
    }
    report.push(`${page.name}: ${added} new photo(s)${files.avatar ? ' + profile photo' : ''}`);
  }

  async function importPlace(place: { id: string; name: string }, folder: string) {
    const files = sortFiles(readdirSync(folder).map((f) => join(folder, f)));
    const ordered = [...(files.cover ? [files.cover] : []), ...files.gallery];
    const { data: existing } = await db.from('place_photos').select('storage_path').eq('place_id', place.id);
    const have = new Set((existing ?? []).map((r) => r.storage_path));
    let added = 0;
    for (const [i, file] of ordered.entries()) {
      const { full, thumb, hash } = await resize(file);
      const path = `${place.id}/own-${hash}.jpg`;
      if (have.has(`place-photos/${path}`)) continue;
      console.log(`  + ${basename(file)}`);
      if (dryRun) continue;
      const up = await upload('place-photos', path, full, thumb);
      const meta = await sharp(full).metadata();
      const { error } = await db.from('place_photos').insert({
        place_id: place.id,
        url: up.url,
        thumb_url: up.thumbUrl,
        storage_path: `place-photos/${path}`,
        width: meta.width ?? null,
        height: meta.height ?? null,
        author,
        license,
        is_owner_upload: false,
        // Your photos come before imported ones (those start at 100); the cover goes first.
        position: file === files.cover ? 0 : 10 + i,
      });
      if (error) throw error;
      added++;
    }
    report.push(`${place.name}: ${added} new photo(s)`);
  }

  (async () => {
    const [{ data: phs }, { data: sts }, { data: places }] = await Promise.all([
      db.from('photographers').select('id,name,owner_id'),
      db.from('studios').select('id,name,owner_id,region'),
      db.from('places').select('id,name,region'),
    ]);
    const pages = [...(phs ?? []).map((p) => ({ ...p, kind: 'photographer' as const })), ...(sts ?? []).map((s) => ({ ...s, kind: 'studio' as const }))];

    for (const entry of readdirSync(dir)) {
      const folder = join(dir, entry);
      if (!statSync(folder).isDirectory() || entry.startsWith('.')) continue;
      if (entry === 'places') {
        for (const sub of readdirSync(folder)) {
          const pf = join(folder, sub);
          if (!statSync(pf).isDirectory() || sub.startsWith('.')) continue;
          const place = matchFolder(sub, places ?? []);
          if (!place || place === 'ambiguous') {
            report.push(`⚠ places/${sub}: ${place ? 'matches more than one place, use the place id as the folder name' : 'no place with this name'}`);
            continue;
          }
          console.log(`→ places/${sub} → ${place.name}`);
          await importPlace(place, pf);
        }
        continue;
      }
      const page = matchFolder(entry, pages);
      if (!page || page === 'ambiguous') {
        report.push(`⚠ ${entry}: ${page ? 'matches more than one page, use the page id as the folder name' : 'no photographer or studio page with this name'}`);
        continue;
      }
      if (!page.owner_id) {
        report.push(`⚠ ${entry}: the page has no owner account yet`);
        continue;
      }
      console.log(`→ ${entry} → ${page.kind} "${page.name}"`);
      await importPage(page.kind, page, folder);
    }

    console.log('\nResult');
    for (const line of report) console.log(`  ${line}`);
    if (dryRun) console.log('\nDry run: nothing was uploaded.');
  })().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}

if (require.main === module) main();
