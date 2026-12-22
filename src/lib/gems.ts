/**
 * Hidden Gems (owner's rules, 9 Dec 2026, docs/owner-business-rules-2026-12-09.md part 6):
 * visitors send a place with their own photo; an approved gem gives 50 points; points become a
 * discount code for a photo session or a studio booking at pages that accept the codes.
 * The database (20261209000600_hidden_gems.sql) checks every rule again.
 */
import type { ProKind } from './plans';
import { pageId } from './remote';
import { sb } from './supabase';
import { uploadPhoto } from './upload';

export const GEM_POINTS = 50;

/** What the sender tells about a gem (owner, 18 Dec 2026: details are required for new gems). */
export type GemEntry = 'free' | 'paid' | 'unknown';
export type GemParking = 'yes' | 'no' | 'unknown';
export type GemDetails = { howToGet: string; bestTime: string; entry: GemEntry | null; entryFee: string; parking: GemParking | null; tips: string };
type DetailRow = { how_to_get: string | null; best_time: string | null; entry: GemEntry | null; entry_fee: string | null; parking: GemParking | null; tips: string | null };
const detailsOf = (r: DetailRow): GemDetails => ({
  howToGet: r.how_to_get ?? '', bestTime: r.best_time ?? '', entry: r.entry, entryFee: r.entry_fee ?? '', parking: r.parking, tips: r.tips ?? '',
});

/** An approved Hidden Gem, shown to everyone in Explore with the sender's name (owner, 16 Dec 2026). */
export type PublicGem = { id: string; title: string; region: string; location: string; description: string; photoUrl: string; creditName: string; coords: { latitude: number; longitude: number } | null } & GemDetails;

export async function publicGems(): Promise<PublicGem[]> {
  const { data, error } = await sb().rpc('public_gems');
  if (error) throw error;
  return ((data ?? []) as ({ id: string; title: string; region: string | null; location: string | null; description: string | null; photo_url: string; credit_name: string; lat: number | null; lng: number | null } & DetailRow)[]).map((r) => ({
    id: r.id, title: r.title, region: r.region ?? '', location: r.location ?? '', description: r.description ?? '', photoUrl: r.photo_url, creditName: r.credit_name,
    coords: r.lat != null && r.lng != null ? { latitude: r.lat, longitude: r.lng } : null,
    ...detailsOf(r),
  }));
}
export const REDEEM_TIERS = [
  { points: 100, percent: 10 },
  { points: 250, percent: 25 },
  { points: 500, percent: 50 },
] as const;
export type AppliesTo = 'photo_session' | 'studio_booking';
export type GemStatus = 'pending' | 'approved' | 'rejected';

export type Gem = {
  id: string; title: string; region: string | null; location: string; description: string;
  photoUrl: string; status: GemStatus; rejectReason: string | null; createdAt: number;
};
export type DiscountCode = { code: string; percent: number; appliesTo: AppliesTo; usedAt: number | null; createdAt: number };
export type PointsEvent = { id: number; delta: number; reason: 'gem_approved' | 'redeemed' | 'admin'; code: string | null; createdAt: number };

const ms = (s: string | null) => (s ? new Date(s).getTime() : null);
function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

type GemRow = {
  id: string; title: string; region: string | null; location: string; description: string;
  photo_url: string; status: GemStatus; reject_reason: string | null; created_at: string;
};
const gemOf = (r: GemRow): Gem => ({
  id: r.id, title: r.title, region: r.region, location: r.location, description: r.description,
  photoUrl: r.photo_url, status: r.status, rejectReason: r.reject_reason, createdAt: ms(r.created_at)!,
});

export async function submitGem(uid: string, g: { title: string; region: string | null; location: string; description: string; photoUri: string; pin?: { latitude: number; longitude: number } | null; details: GemDetails }) {
  const id = `gem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const up = await uploadPhoto('places', uid, id, g.photoUri);
  check(await sb().from('hidden_gems').insert({
    title: g.title.trim(), region: g.region, location: g.location.trim(), description: g.description.trim(),
    photo_url: up.url, photo_path: up.path, own_photo: true,
    how_to_get: g.details.howToGet.trim(), best_time: g.details.bestTime.trim(), entry: g.details.entry,
    entry_fee: g.details.entry === 'paid' ? g.details.entryFee.trim() || null : null,
    parking: g.details.parking, tips: g.details.tips.trim() || null,
    ...(g.pin ? { lat: g.pin.latitude, lng: g.pin.longitude } : {}),
  }));
}

export async function myGems(): Promise<Gem[]> {
  // Only this person's own gems: admins can read everyone's, which must not show here.
  const uid = (await sb().auth.getSession()).data.session?.user.id;
  if (!uid) return [];
  const rows = check(await sb().from('hidden_gems').select('id,title,region,location,description,photo_url,status,reject_reason,created_at').eq('user_id', uid).order('created_at', { ascending: false }));
  return (rows as GemRow[]).map(gemOf);
}

export async function withdrawGem(id: string) {
  check(await sb().from('hidden_gems').delete().eq('id', id));
}

export async function myPoints(): Promise<number> {
  const rows = check(await sb().from('user_points').select('balance').limit(1));
  return (rows as { balance: number }[])[0]?.balance ?? 0;
}

export async function myPointsHistory(): Promise<PointsEvent[]> {
  const rows = check(await sb().from('points_events').select('id,delta,reason,code,created_at').order('created_at', { ascending: false }).limit(50));
  return (rows as { id: number; delta: number; reason: PointsEvent['reason']; code: string | null; created_at: string }[]).map((r) => ({
    id: r.id, delta: r.delta, reason: r.reason, code: r.code, createdAt: ms(r.created_at)!,
  }));
}

export async function myCodes(): Promise<DiscountCode[]> {
  const rows = check(await sb().from('discount_codes').select('code,percent_off,applies_to,used_at,created_at').order('created_at', { ascending: false }));
  return (rows as { code: string; percent_off: number; applies_to: AppliesTo; used_at: string | null; created_at: string }[]).map((r) => ({
    code: r.code, percent: r.percent_off, appliesTo: r.applies_to, usedAt: ms(r.used_at), createdAt: ms(r.created_at)!,
  }));
}

export async function redeem(points: number, appliesTo: AppliesTo): Promise<string> {
  return check(await sb().rpc('redeem_points', { p_points: points, p_applies_to: appliesTo })) as string;
}

/* ------------------------------------------------------------- admin */

export type AdminGem = Gem & GemDetails & { userName: string; coords: { latitude: number; longitude: number } | null; placeId: string | null };

export async function adminGems(status: GemStatus = 'pending'): Promise<AdminGem[]> {
  const rows = check(await sb().rpc('admin_gems', { p_status: status }));
  return (rows as (GemRow & DetailRow & { user_name: string; lat: number | null; lng: number | null; place_id: string | null })[]).map((r) => ({
    ...gemOf({ ...r, reject_reason: null }), ...detailsOf(r), userName: r.user_name,
    coords: r.lat != null && r.lng != null ? { latitude: r.lat, longitude: r.lng } : null, placeId: r.place_id,
  }));
}

/** Admin: remove a gem from Hidden Gems for good (owner, 22 Dec 2026). Points already given stay. */
export async function adminDeleteGem(id: string) {
  check(await sb().from('hidden_gems').delete().eq('id', id));
}

export async function adminReviewGem(id: string, approve: boolean, reason?: string) {
  check(await sb().rpc('admin_review_gem', { p_gem: id, p_approve: approve, p_reason: reason ?? null }));
}

/** Owner (18 Dec 2026): an approved gem becomes a full live place (like Raouche), photo credited to the sender. */
export type GemPlaceForm = {
  name: string; nameAr: string; type: string; region: string; description: string; descriptionAr: string;
  lat: number; lng: number; bestTime: string; bestTimeAr: string; hours: string;
  entryStatus: 'free' | 'paid' | 'check'; entryFee: string; entryFeeAr: string; parking: boolean | null; warning: string; warningAr: string;
};

export async function adminGemToPlace(gemId: string, f: GemPlaceForm): Promise<string> {
  return check(await sb().rpc('admin_gem_to_place', {
    p_gem: gemId, p_name: f.name, p_name_ar: f.nameAr, p_type: f.type, p_region: f.region,
    p_description: f.description, p_description_ar: f.descriptionAr, p_lat: f.lat, p_lng: f.lng,
    p_best_time: f.bestTime, p_best_time_ar: f.bestTimeAr, p_hours: f.hours,
    p_entry_status: f.entryStatus, p_entry_fee: f.entryFee, p_entry_fee_ar: f.entryFeeAr, p_parking: f.parking,
    p_warning: f.warning, p_warning_ar: f.warningAr,
  })) as string;
}

/* ------------------------------------------- photographers and studios */

/** Pages that accept SnapSpotter codes (shown as a badge on public pages). */
export async function acceptsCodes(kind: ProKind, id: string): Promise<boolean> {
  const rows = check(await sb().from('code_partners').select('page_id').eq('page_kind', kind).eq('page_id', id).limit(1));
  return (rows as unknown[]).length > 0;
}

export async function setAcceptsCodes(kind: ProKind, uid: string, on: boolean) {
  const id = pageId(kind, uid);
  if (on) check(await sb().from('code_partners').upsert({ page_kind: kind, page_id: id }, { onConflict: 'page_kind,page_id', ignoreDuplicates: true }));
  else check(await sb().from('code_partners').delete().eq('page_kind', kind).eq('page_id', id));
}

/** Checks a client's code for one of my pages; with mark=true it is marked used. */
export async function applyCode(kind: ProKind, uid: string, code: string, mark: boolean): Promise<{ percent: number }> {
  const rows = check(await sb().rpc('use_discount_code', { p_kind: kind, p_page: pageId(kind, uid), p_code: code.trim(), p_mark: mark }));
  const r = (rows as { percent_off: number }[])[0];
  return { percent: r.percent_off };
}

/** Database refusals → text keys in gems.*. */
export function gemErrorKey(e: unknown): string {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  for (const k of ['GEM_DETAILS_NEEDED', 'LOCATION_NEEDED', 'GEM_ALREADY_PLACE', 'GEM_QUEUE_FULL', 'NOT_ENOUGH_POINTS', 'CODE_NOT_FOUND', 'CODE_USED', 'CODE_OWN', 'CODE_WRONG_KIND', 'CODES_NOT_ACCEPTED', 'ACCOUNT_SUSPENDED'])
    if (m.includes(k)) return `gems.err_${k.toLowerCase()}`;
  return '';
}
