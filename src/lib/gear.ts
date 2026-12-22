/**
 * Equipment for sale (owner, 11 Dec 2026): second-hand cameras, lenses, lights...
 * Anyone with a confirmed account lists; buyers reach the seller on WhatsApp.
 * The seller's number is never in the list: gear_contact() reveals it on tap (daily limit).
 */
import { uploadPhoto } from './upload';
import { t } from '../i18n';
import { sb } from './supabase';

export const GEAR_CATEGORIES = ['camera', 'lens', 'lighting', 'drone', 'tripod', 'audio', 'bag', 'accessory', 'other'] as const;
export type GearCategory = (typeof GEAR_CATEGORIES)[number] | 'frame_wood' | 'frame_metal' | 'frame_classic' | 'frame_modern' | 'frame_printed' | 'frame_other';
export const GEAR_CONDITIONS = ['new', 'like_new', 'good', 'fair'] as const;
export type GearCondition = (typeof GEAR_CONDITIONS)[number];
export const GEAR_MAX_PHOTOS = 4;
/** Owner (12 Dec 2026): an item is for sale or for rent (rent price is per day). */
export type GearDeal = 'sale' | 'rent' | 'frame';
/** Owner (13 Dec 2026): frames (frame shops and photographers; an admin approves each one). */
export const FRAME_CATEGORIES = ['frame_wood', 'frame_metal', 'frame_classic', 'frame_modern', 'frame_printed', 'frame_other'] as const;
/** "$500", "$20/day" for rent, or "Ask for the price". */
export const gearPrice = (g: { priceUsd: number | null; deal: GearDeal }) =>
  g.priceUsd == null ? t('sales.ask_price') : g.deal === 'rent' ? t('gear_rent.per_day', { price: g.priceUsd }) : `$${g.priceUsd}`;
export const gearDeal = (v: unknown): GearDeal => (v === 'rent' ? 'rent' : v === 'frame' ? 'frame' : 'sale');

export type GearItem = {
  id: string;
  ownerId: string;
  sellerName: string;
  title: string;
  category: GearCategory;
  condition: GearCondition;
  priceUsd: number | null;
  details: string;
  region: string;
  photos: string[];
  thumbUrl: string | null;
  status: 'pending' | 'listed' | 'sold' | 'hidden';
  deal: GearDeal;
  /** Frames: e.g. "30 × 40 cm". */
  sizeText: string;
  createdAt: number;
};

// Every column but the WhatsApp number (not readable directly).
const COLS = 'id,owner_id,seller_name,title,category,condition,price_usd,details,region,photos,thumb_url,status,deal,size_text,created_at';
type Row = {
  id: string; owner_id: string; seller_name: string; title: string; category: GearCategory; condition: GearCondition;
  price_usd: number | string | null; details: string | null; region: string | null; photos: string[]; thumb_url: string | null;
  status: GearItem['status']; deal: GearDeal | null; size_text?: string | null; created_at: string;
};
const toItem = (r: Row): GearItem => ({
  id: r.id, ownerId: r.owner_id, sellerName: r.seller_name, title: r.title, category: r.category, condition: r.condition,
  priceUsd: r.price_usd == null ? null : Number(r.price_usd), details: r.details ?? '', region: r.region ?? '',
  photos: r.photos ?? [], thumbUrl: r.thumb_url, status: r.status, deal: gearDeal(r.deal), sizeText: r.size_text ?? '', createdAt: new Date(r.created_at).getTime(),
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

export async function listGear(deal: GearDeal = 'sale'): Promise<GearItem[]> {
  const rows = check(await sb().from('gear_items').select(COLS).eq('deal', deal).in('status', ['listed', 'sold']).eq('hidden', false).order('created_at', { ascending: false }).limit(300));
  return (rows as unknown as Row[]).map(toItem);
}

export async function getGear(id: string): Promise<GearItem | null> {
  const row = check(await sb().from('gear_items').select(COLS).eq('id', id).maybeSingle());
  return row ? toItem(row as unknown as Row) : null;
}

export async function listMyGear(): Promise<GearItem[]> {
  const uid = await myUid();
  const rows = check(await sb().from('gear_items').select(COLS).eq('owner_id', uid).order('created_at', { ascending: false }));
  return (rows as unknown as Row[]).map(toItem);
}

/** The seller's WhatsApp number (logged, daily limit). */
export async function gearContact(id: string): Promise<string> {
  const { data, error } = await sb().rpc('gear_contact', { p_item: id });
  if (error) throw new Error(error.message);
  return String(data).replace(/^\+/, ''); // wa.me wants digits only
}

export type NewGear = {
  title: string; category: GearCategory; condition: GearCondition; priceUsd: number | null;
  details: string; region: string; whatsapp: string; photoUris: string[]; deal: GearDeal; sizeText?: string;
};

export async function postGear(g: NewGear): Promise<void> {
  const uid = await myUid();
  const stamp = Date.now().toString(36);
  const ups = await Promise.all(
    g.photoUris.slice(0, GEAR_MAX_PHOTOS).map((uri, i) => uploadPhoto('portfolio', uid, `gear-${stamp}-${i}`, uri)),
  );
  check(
    await sb().from('gear_items').insert({
      deal: g.deal, size_text: g.sizeText?.trim() || null, title: g.title.trim(), category: g.category, condition: g.condition, price_usd: g.priceUsd,
      details: g.details.trim() || null, region: g.region || null, whatsapp: g.whatsapp,
      photos: ups.map((u) => u.url), thumb_url: ups[0]?.thumbUrl ?? null,
    }),
  );
}

/** Admin: frames waiting for approval, oldest first. */
export async function pendingFrames(): Promise<GearItem[]> {
  const rows = check(await sb().from('gear_items').select(COLS).eq('deal', 'frame').eq('status', 'pending').order('created_at').limit(200));
  return (rows as unknown as Row[]).map(toItem);
}

/** The owner changes the words or the price of a posted item (owner, 22 Dec 2026). */
export async function updateGear(id: string, f: { title: string; priceUsd: number | null; details: string }) {
  if (f.title.trim().length < 2) throw new Error(t('gear.need_title'));
  check(await sb().from('gear_items').update({ title: f.title.trim(), price_usd: f.priceUsd, details: f.details.trim() || null }).eq('id', id));
}

export async function setGearStatus(id: string, status: 'listed' | 'sold' | 'hidden') {
  check(await sb().from('gear_items').update({ status }).eq('id', id));
}

export async function deleteGear(item: GearItem) {
  check(await sb().from('gear_items').delete().eq('id', item.id));
  // The photo files go too (the seller's own folder).
  const paths = item.photos.flatMap((url) => {
    const m = url.match(/\/portfolio\/(.+?\.jpg)/);
    return m ? [m[1], m[1].replace(/\.jpg$/, '_thumb.jpg')] : [];
  });
  if (paths.length) await sb().storage.from('portfolio').remove(paths);
}

export const gearErrorKey = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes('GEAR_VERIFY')) return 'gear.err_verify';
  if (m.includes('GEAR_LIMIT')) return 'gear.err_limit';
  if (m.includes('RATE_LIMIT')) return 'store.rate_limit';
  if (m.includes('SIGN_IN_REQUIRED')) return 'c_contact.sign_in_required';
  if (m.includes('CONTACT_LIMIT')) return 'c_contact.limit';
  if (m.includes('BLOCKED')) return 'c_contact.blocked';
  if (m.includes('NOT_FOUND')) return 'gear.not_found';
  if (/network|fetch/i.test(m)) return 'c_contact.offline';
  return 'gear.failed';
};
