import { t } from '../i18n';
/**
 * Photographer jobs and photos for sale (owner's decision, 9 Dec 2026, PLAN.md end).
 * Nothing is paid in the app: people reach each other on WhatsApp.
 */
import { newId } from './ids';
import { compressForUpload, readBytes } from './upload';
import { pageId, type ProKind } from './remote';
import { sb } from './supabase';

export const JOB_ROLES = ['photographer', 'videographer', 'assistant', 'editor', 'other'] as const;
export type JobRole = (typeof JOB_ROLES)[number];

export type Job = {
  id: string;
  ownerId: string;
  pageKind: ProKind;
  pageId: string;
  role: JobRole;
  title: string;
  details: string;
  region: string;
  shootDate: string | null;
  pay: string;
  status: 'open' | 'closed';
  createdAt: number;
};

export type SalePhoto = {
  id: string;
  ownerId: string;
  pageKind: ProKind;
  pageId: string;
  title: string;
  priceUsd: number | null;
  previewUrl: string | null;
  sha256: string | null;
  status: 'processing' | 'listed' | 'hidden' | 'sold';
  /** Owner (13 Dec 2026): old photos (archive) or new photos. */
  era: SaleEra;
  createdAt: number;
};
export type SaleEra = 'old' | 'new';
export const SALE_ERAS: SaleEra[] = ['new', 'old'];

type JobRow = {
  id: string; owner_id: string; page_kind: ProKind; page_id: string; role: JobRole; title: string; details: string | null;
  region: string | null; shoot_date: string | null; pay: string | null; status: 'open' | 'closed'; created_at: string;
};
type SaleRow = {
  id: string; owner_id: string; page_kind: ProKind; page_id: string; title: string | null; price_usd: number | string | null;
  preview_url: string | null; original_sha256: string | null; status: SalePhoto['status']; era?: SaleEra | null; created_at: string;
};

const toJob = (r: JobRow): Job => ({
  id: r.id, ownerId: r.owner_id, pageKind: r.page_kind, pageId: r.page_id, role: r.role, title: r.title,
  details: r.details ?? '', region: r.region ?? '', shootDate: r.shoot_date, pay: r.pay ?? '', status: r.status,
  createdAt: new Date(r.created_at).getTime(),
});
const toSale = (r: SaleRow): SalePhoto => ({
  id: r.id, ownerId: r.owner_id, pageKind: r.page_kind, pageId: r.page_id, title: r.title ?? '',
  priceUsd: r.price_usd == null ? null : Number(r.price_usd), previewUrl: r.preview_url, sha256: r.original_sha256,
  status: r.status, era: r.era === 'old' ? 'old' : 'new', createdAt: new Date(r.created_at).getTime(),
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

async function myUid(): Promise<string> {
  const { data } = await sb().auth.getUser();
  if (!data.user) throw new Error('SIGN_IN_REQUIRED');
  return data.user.id;
}

/* ---------------------------------- jobs ---------------------------------- */

/** Open jobs from published pages, newest first (the server hides the rest). */
export async function listJobs(): Promise<Job[]> {
  const rows = check(await sb().from('job_posts').select('*').eq('status', 'open').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(200));
  return (rows as JobRow[]).map(toJob);
}

export async function listMyJobs(): Promise<Job[]> {
  const uid = await myUid();
  const rows = check(await sb().from('job_posts').select('*').eq('owner_id', uid).order('created_at', { ascending: false }));
  return (rows as JobRow[]).map(toJob);
}

export type NewJob = { kind: ProKind; role: JobRole; title: string; details: string; region: string; shootDate: string | null; pay: string };

export async function postJob(j: NewJob): Promise<void> {
  const uid = await myUid();
  check(
    await sb().from('job_posts').insert({
      owner_id: uid, page_kind: j.kind, page_id: pageId(j.kind, uid), role: j.role, title: j.title.trim(),
      details: j.details.trim() || null, region: j.region || null, shoot_date: j.shootDate, pay: j.pay.trim() || null,
    }),
  );
}

/** The owner changes a posted job (owner, 22 Dec 2026). */
export async function updateJob(id: string, f: { title: string; details: string; pay: string }) {
  if (f.title.trim().length < 2) throw new Error(t('more_menu.title_short'));
  check(await sb().from('job_posts').update({ title: f.title.trim(), details: f.details.trim() || null, pay: f.pay.trim() || null }).eq('id', id));
}

export async function setJobStatus(id: string, status: 'open' | 'closed') {
  check(await sb().from('job_posts').update({ status }).eq('id', id));
}

export async function deleteJob(id: string) {
  check(await sb().from('job_posts').delete().eq('id', id));
}

/* ------------------------------ photos for sale ----------------------------- */

export async function listSalePhotos(): Promise<SalePhoto[]> {
  const rows = check(await sb().from('sale_photos').select('*').in('status', ['listed', 'sold']).not('preview_url', 'is', null).order('created_at', { ascending: false }).limit(300));
  return (rows as SaleRow[]).map(toSale);
}

export async function getSalePhoto(id: string): Promise<SalePhoto | null> {
  const row = check(await sb().from('sale_photos').select('*').eq('id', id).maybeSingle());
  return row ? toSale(row as SaleRow) : null;
}

export async function listMySalePhotos(): Promise<SalePhoto[]> {
  const uid = await myUid();
  const rows = check(await sb().from('sale_photos').select('*').eq('owner_id', uid).order('created_at', { ascending: false }));
  return (rows as SaleRow[]).map(toSale);
}

/** May this page sell? (A paid plan that is running; the free trial doesn't count.) */
export async function canSell(kind: ProKind): Promise<boolean> {
  const uid = await myUid();
  const { data, error } = await sb().rpc('can_sell', { kind, pid: pageId(kind, uid) });
  if (error) throw new Error(error.message);
  return !!data;
}

/**
 * Upload a photo for sale: the full photo and a smaller copy go to the private bucket,
 * then the server makes the marked preview and the fingerprint (make-sale-preview).
 */
export async function addSalePhoto(kind: ProKind, localUri: string, title: string, priceUsd: number | null, era: SaleEra = 'new'): Promise<void> {
  const uid = await myUid();
  const id = newId(); // a real UUID: the table's id column refuses anything else
  const original = `${uid}/${id}.jpg`;
  const source = `${uid}/${id}_src.jpg`;
  const bucket = sb().storage.from('sale-originals');
  const [full, small] = await Promise.all([compressForUpload(localUri, 4000, 0.92), compressForUpload(localUri, 1400, 0.85)]);
  const opts = { contentType: 'image/jpeg', upsert: true };
  const [a, b] = await Promise.all([bucket.upload(original, await readBytes(full), opts), bucket.upload(source, await readBytes(small), opts)]);
  if (a.error) throw new Error(a.error.message);
  if (b.error) throw new Error(b.error.message);
  check(
    await sb().from('sale_photos').insert({
      id, owner_id: uid, page_kind: kind, page_id: pageId(kind, uid), title: title.trim() || null, price_usd: priceUsd, era,
      original_path: original, source_path: source,
    }),
  );
  const { error } = await sb().functions.invoke('make-sale-preview', { body: { photo_id: id } });
  if (error) throw new Error(error.message);
}

/** The owner changes a photo's title or price (owner, 22 Dec 2026). */
export async function updateSalePhoto(id: string, f: { title: string; priceUsd: number | null }) {
  check(await sb().from('sale_photos').update({ title: f.title.trim() || null, price_usd: f.priceUsd }).eq('id', id));
}

export async function setSaleStatus(id: string, status: 'listed' | 'hidden' | 'sold') {
  check(await sb().from('sale_photos').update({ status }).eq('id', id));
}

export async function deleteSalePhoto(p: SalePhoto) {
  check(await sb().from('sale_photos').delete().eq('id', p.id));
  // The files go too (the owner's own folder).
  await sb().storage.from('sale-originals').remove([`${p.ownerId}/${p.id}.jpg`, `${p.ownerId}/${p.id}_src.jpg`]);
}

/** iPhone can't block screenshots: we tell the seller instead. */
export async function reportScreenshot(photoId: string, platform: string) {
  const { data } = await sb().auth.getUser();
  if (!data.user) return;
  await sb().from('sale_screenshots').insert({ photo_id: photoId, user_id: data.user.id, platform });
}

/** Google Lens search for copies of the preview on the web (owner: "بدي أعرف إذا انشرت"). */
export const webSearchUrl = (previewUrl: string) => `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(previewUrl.split('?')[0])}`;
