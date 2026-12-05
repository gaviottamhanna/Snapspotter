/**
 * Loads many unclaimed pages at once from a spreadsheet (CSV), for inviting the first
 * photographers, studios and places. Template: data/pages_template.csv.
 *
 *   npm run import:pages -- data/my_pages.csv            # create the pages
 *   npm run import:pages -- data/my_pages.csv --dry-run  # check the file only
 *
 * Columns (first row = these names; order does not matter):
 *   kind           photographer | studio | place
 *   name           page name
 *   region         a region from the app (Beirut, Batroun, Chouf, Mount Lebanon…)
 *   instagram      @name or name (optional)
 *   whatsapp       Lebanese mobile, e.g. 70 123 456 (optional; private, used for the invite)
 *   type           places only: Rooftop, Beach, Nature, Heritage, Street, Café, Villa, Apartment, Yacht
 *   photos_folder  optional folder of photos for the page (resized and uploaded)
 *   notes          ignored by the script (for you)
 *
 * Pages that already exist with the same kind and name are skipped. At the end it writes
 * data/pages_invites.csv with each page's invite link, ready to send from Admin → Pages and invites.
 *
 * Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (see SETUP_KEYS.md).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { normalizeInstagram, normalizeWhatsApp } from '../src/lib/contactFormat';
import { inviteLinks } from '../src/lib/invite';
import { PLACE_TYPES, REGIONS } from '../src/types';

try {
  process.loadEnvFile('.env');
} catch {
  // no .env: use the shell's environment
}

/** Minimal CSV reader: commas, quotes ("a, b"), doubled quotes, Windows line endings. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') row.push(cell), (cell = '');
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell), rows.push(row), (row = []), (cell = '');
    } else cell += ch;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!header) return [];
  const keys = header.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

export type PageRow = { line: number; kind: 'photographer' | 'studio' | 'place'; name: string; region: string; instagram?: string; whatsapp?: string; type?: string; photos?: string };

/** Checks every row; returns the good rows and a list of problems with line numbers. */
export function validate(rows: Record<string, string>[]): { ok: PageRow[]; errors: string[] } {
  const ok: PageRow[] = [];
  const errors: string[] = [];
  const regionOf = (r: string) => REGIONS.find((x) => x.toLowerCase() === r.toLowerCase());
  const typeOf = (r: string) => PLACE_TYPES.find((x) => x.toLowerCase() === r.toLowerCase());
  rows.forEach((r, i) => {
    const line = i + 2;
    const problems: string[] = [];
    const kind = r.kind?.toLowerCase();
    if (kind !== 'photographer' && kind !== 'studio' && kind !== 'place') problems.push('kind must be photographer, studio or place');
    if (!r.name) problems.push('name is empty');
    const region = regionOf(r.region ?? '');
    if (!region) problems.push(`unknown region "${r.region ?? ''}"`);
    const whatsapp = r.whatsapp ? normalizeWhatsApp(r.whatsapp) : undefined;
    if (whatsapp === null) problems.push(`"${r.whatsapp}" is not a Lebanese mobile number`);
    const instagram = r.instagram ? normalizeInstagram(r.instagram) : undefined;
    if (instagram === null) problems.push(`"${r.instagram}" is not an Instagram name`);
    const type = r.type ? typeOf(r.type) : undefined;
    if (kind === 'place' && !type) problems.push(`places need a type (${PLACE_TYPES.join(', ')})`);
    if (problems.length) return void errors.push(`line ${line} (${r.name || 'no name'}): ${problems.join('; ')}`);
    ok.push({
      line,
      kind: kind as PageRow['kind'],
      name: r.name,
      region: region!,
      instagram: instagram ?? undefined,
      whatsapp: whatsapp ?? undefined,
      type,
      photos: r.photos_folder || undefined,
    });
  });
  return { ok, errors };
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith('--'));
  const dryRun = args.includes('--dry-run');
  if (!file || !existsSync(file)) {
    console.error('Usage: npm run import:pages -- data/my_pages.csv [--dry-run]\nStart from data/pages_template.csv.');
    process.exit(1);
  }
  const { ok, errors } = validate(parseCsv(readFileSync(file, 'utf8')));
  for (const e of errors) console.log(`✗ ${e}`);
  console.log(`${ok.length} row(s) OK, ${errors.length} with problems.`);
  if (dryRun) return console.log('Dry run: nothing created.');
  if (errors.length) console.log('Rows with problems are skipped. Fix them and run again: existing pages are not duplicated.\n');

  const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Set EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first (see SETUP_KEYS.md).');
    process.exit(1);
  }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const table = { photographer: 'photographers', studio: 'studios', place: 'places' } as const;
  const out: string[][] = [['kind', 'name', 'page_id', 'invite_link', 'whatsapp']];

  for (const r of ok) {
    const { data: existing } = await db.from(table[r.kind]).select('id').eq('name', r.name).limit(1);
    if (existing?.length) {
      console.log(`= ${r.name}: already exists, skipped`);
      continue;
    }
    const { data, error } = await db.rpc('admin_create_page', {
      p_kind: r.kind, p_name: r.name, p_region: r.region, p_instagram: r.instagram ?? null, p_whatsapp: r.whatsapp ?? null, p_type: r.type ?? null,
    });
    if (error) {
      console.log(`✗ line ${r.line} ${r.name}: ${error.message}`);
      continue;
    }
    const { page_id: id, code } = (data as { page_id: string; code: string }[])[0];
    let photos = 0;
    if (r.photos) {
      const dir = resolve(r.photos);
      const files = existsSync(dir) ? readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f)).sort() : [];
      if (!files.length) console.log(`  (no photos found in ${r.photos})`);
      const bucket = r.kind === 'place' ? 'place-photos' : 'portfolio';
      for (const [position, f] of files.entries()) {
        const input = readFileSync(join(dir, f));
        const full = await sharp(input).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
        const thumb = await sharp(input).rotate().resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 72, mozjpeg: true }).toBuffer();
        const path = `imports/${id}/${position}.jpg`;
        const opts = { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' };
        await db.storage.from(bucket).upload(path, full, opts);
        await db.storage.from(bucket).upload(path.replace('.jpg', '_thumb.jpg'), thumb, opts);
        const pub = (p: string) => db.storage.from(bucket).getPublicUrl(p).data.publicUrl;
        const { error: e } = await db.rpc('admin_add_page_photo', { p_kind: r.kind, p_id: id, p_url: pub(path), p_thumb: pub(path.replace('.jpg', '_thumb.jpg')), p_path: path, p_position: position });
        if (e) console.log(`  photo ${f}: ${e.message}`);
        else photos++;
      }
    }
    console.log(`+ ${r.name} (${r.kind}${photos ? `, ${photos} photos` : ''})`);
    out.push([r.kind, r.name, id, inviteLinks(code).web, r.whatsapp ?? '']);
  }

  if (out.length > 1) {
    const csv = out.map((row) => row.map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n') + '\n';
    writeFileSync('data/pages_invites.csv', csv);
    console.log(`\n${out.length - 1} page(s) created. Invite links: data/pages_invites.csv (also in Admin → Pages and invites).`);
  } else console.log('\nNothing new to create.');
}

if (require.main === module)
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
