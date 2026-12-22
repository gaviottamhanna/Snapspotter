/**
 * Marketing / advertising agencies (owner, 13 Dec 2026): an agency page with its services and
 * packages; people pick a package and contact the agency on WhatsApp (nothing paid in the app).
 * An admin approves each new page. The WhatsApp number is never in the list: agency_contact()
 * reveals it on tap (daily limit).
 */
import { t } from '../i18n';
import { sb } from './supabase';
import { uploadPhoto } from './upload';

export const AGENCY_SERVICES = ['social_media', 'ads', 'content', 'branding', 'photo_video', 'influencer', 'web', 'events', 'other'] as const;
export type AgencyService = (typeof AGENCY_SERVICES)[number];
export const AGENCY_MAX_PHOTOS = 6;
export const AGENCY_MAX_PACKAGES = 8;

import { toPackages, type AgencyPackage } from './agencyFormat';

export { startingPrice, toPackages, type AgencyPackage } from './agencyFormat';
export type AgencyStatus = 'pending' | 'published' | 'declined';

export type Agency = {
  id: string;
  ownerId: string;
  name: string;
  logoUrl: string | null;
  about: string;
  services: AgencyService[];
  region: string;
  instagram: string;
  website: string;
  photos: string[];
  packages: AgencyPackage[];
  status: AgencyStatus;
  paused: boolean;
  createdAt: number;
  /** On the Premium plan: blue tick and first in the Agencies list (owner, 16 Dec 2026). */
  tick?: boolean;
};

const COLS = 'id,owner_id,name,logo_url,about,services,region,instagram,website,photos,packages,status,paused,created_at';
type Row = {
  id: string; owner_id: string; name: string; logo_url: string | null; about: string | null; services: string[] | null;
  region: string | null; instagram: string | null; website: string | null; photos: string[] | null;
  packages: unknown; status: AgencyStatus; paused: boolean; created_at: string;
};

const toAgency = (r: Row): Agency => ({
  id: r.id, ownerId: r.owner_id, name: r.name, logoUrl: r.logo_url, about: r.about ?? '',
  services: (r.services ?? []).filter((s): s is AgencyService => (AGENCY_SERVICES as readonly string[]).includes(s)),
  region: r.region ?? '', instagram: r.instagram ?? '', website: r.website ?? '', photos: r.photos ?? [],
  packages: toPackages(r.packages), status: r.status, paused: r.paused, createdAt: new Date(r.created_at).getTime(),
});

/** "$300 / month", "$500", or "Ask for the price". */
export const packagePrice = (p: AgencyPackage) =>
  p.priceUsd == null ? t('sales.ask_price') : p.period === 'month' ? t('agency.per_month', { price: p.priceUsd }) : `$${p.priceUsd}`;

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

async function myUid(): Promise<string> {
  const { data } = await sb().auth.getUser();
  if (!data.user) throw new Error('SIGN_IN_REQUIRED');
  return data.user.id;
}

/** Published agencies, newest first. */
export async function listAgencies(): Promise<Agency[]> {
  const [rows, pro] = await Promise.all([
    sb().from('agencies').select(COLS).eq('status', 'published').eq('paused', false).order('created_at', { ascending: false }).limit(300).then(check),
    sb().from('pro_pages').select('page_id').eq('page_kind', 'agency').eq('premium', true).then((r) => (r.error ? [] : r.data ?? [])),
  ]);
  const premium = new Set((pro as { page_id: string }[]).map((r) => r.page_id));
  const list = (rows as unknown as Row[]).map((r) => ({ ...toAgency(r), tick: premium.has(r.id) }));
  return [...list.filter((a) => a.tick), ...list.filter((a) => !a.tick)];
}

export async function getAgency(id: string): Promise<Agency | null> {
  const row = check(await sb().from('agencies').select(COLS).eq('id', id).maybeSingle());
  return row ? toAgency(row as unknown as Row) : null;
}

export async function myAgency(): Promise<Agency | null> {
  const uid = await myUid();
  const row = check(await sb().from('agencies').select(COLS).eq('owner_id', uid).maybeSingle());
  return row ? toAgency(row as unknown as Row) : null;
}

/** The agency's WhatsApp number, digits only (logged, daily limit). */
export async function agencyContact(id: string): Promise<string> {
  const { data, error } = await sb().rpc('agency_contact', { p_id: id });
  if (error) throw new Error(error.message);
  return String(data).replace(/^\+/, '');
}

export type AgencyInput = {
  name: string; about: string; services: AgencyService[]; region: string; instagram: string; website: string;
  whatsapp: string; packages: AgencyPackage[]; paused: boolean;
  /** Local file (new) or an https address (kept). */
  logo: string | null;
  photos: string[];
};

const isRemote = (u: string) => /^https:\/\//.test(u);

/** Creates or updates my agency page. A new page waits for an admin. */
export async function saveAgency(a: AgencyInput, existing: Agency | null): Promise<void> {
  const uid = await myUid();
  const stamp = Date.now().toString(36);
  const logo = a.logo == null ? null : isRemote(a.logo) ? a.logo : (await uploadPhoto('portfolio', uid, `agency-logo-${stamp}`, a.logo)).thumbUrl;
  const photos = await Promise.all(
    // The plan's limit is applied by the caller and by the database (guard_agency_photos).
    a.photos.map(async (u, i) => (isRemote(u) ? u : (await uploadPhoto('portfolio', uid, `agency-${stamp}-${i}`, u)).url)),
  );
  const row = {
    name: a.name.trim(), about: a.about.trim() || null, services: a.services, region: a.region || null,
    instagram: a.instagram.replace(/^@/, '').trim() || null, website: a.website.trim() || null, whatsapp: a.whatsapp,
    packages: a.packages.slice(0, AGENCY_MAX_PACKAGES).map((p) => ({ name: p.name.trim(), price_usd: p.priceUsd, period: p.period, includes: p.includes.trim() })),
    paused: a.paused, logo_url: logo, photos,
  };
  if (existing) check(await sb().from('agencies').update(row).eq('id', existing.id));
  else check(await sb().from('agencies').insert(row));
}

export async function deleteMyAgency(id: string) {
  check(await sb().from('agencies').delete().eq('id', id));
}

/** Admin: pages by status, oldest first. */
export async function adminAgencies(status: AgencyStatus): Promise<Agency[]> {
  const rows = check(await sb().from('agencies').select(COLS).eq('status', status).order('created_at').limit(200));
  return (rows as unknown as Row[]).map(toAgency);
}

export async function reviewAgency(id: string, approve: boolean) {
  const { error } = await sb().rpc('review_agency', { p_id: id, p_approve: approve });
  if (error) throw new Error(error.message);
}

export const agencyErrorKey = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes('AGENCY_VERIFY')) return 'gear.err_verify';
  if (m.includes('BAD_PACKAGE')) return 'agency.err_package';
  if (m.includes('duplicate key')) return 'agency.err_one_page';
  if (m.includes('SIGN_IN_REQUIRED')) return 'c_contact.sign_in_required';
  if (m.includes('CONTACT_LIMIT')) return 'c_contact.limit';
  if (m.includes('BLOCKED')) return 'c_contact.blocked';
  if (m.includes('NOT_FOUND')) return 'agency.not_found';
  if (/network|fetch/i.test(m)) return 'c_contact.offline';
  return 'agency.failed';
};
