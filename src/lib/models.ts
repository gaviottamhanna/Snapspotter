/**
 * Models (owner, 16 Dec 2026): fashion, commercial, food / hands, beauty... models have their own
 * section. 18+ only, free for now, an admin approves each page (and new photos). The WhatsApp
 * number is never in the list: model_contact() reveals it on tap (daily limit).
 */
import { sb } from './supabase';
import { uploadPhoto } from './upload';
import { MODEL_TYPES, type ModelExperience, type ModelGender, type ModelType } from './modelFormat';

export * from './modelFormat';
export const MODEL_MAX_PHOTOS = 10;
export type ModelStatus = 'pending' | 'published' | 'declined';

export type Model = {
  id: string;
  ownerId: string;
  name: string;
  photoUrl: string | null;
  about: string;
  types: ModelType[];
  gender: ModelGender;
  birthYear: number;
  heightCm: number | null;
  experience: ModelExperience;
  region: string;
  instagram: string;
  rateFromUsd: number | null;
  photos: string[];
  status: ModelStatus;
  paused: boolean;
  createdAt: number;
};

const COLS = 'id,owner_id,name,photo_url,about,types,gender,birth_year,height_cm,experience,region,instagram,rate_from_usd,photos,status,paused,created_at';
type Row = {
  id: string; owner_id: string; name: string; photo_url: string | null; about: string | null; types: string[] | null;
  gender: ModelGender; birth_year: number; height_cm: number | null; experience: ModelExperience; region: string | null;
  instagram: string | null; rate_from_usd: number | string | null; photos: string[] | null; status: ModelStatus; paused: boolean; created_at: string;
};

const toModel = (r: Row): Model => ({
  id: r.id, ownerId: r.owner_id, name: r.name, photoUrl: r.photo_url, about: r.about ?? '',
  types: (r.types ?? []).filter((s): s is ModelType => (MODEL_TYPES as readonly string[]).includes(s)),
  gender: r.gender, birthYear: r.birth_year, heightCm: r.height_cm, experience: r.experience, region: r.region ?? '',
  instagram: r.instagram ?? '', rateFromUsd: r.rate_from_usd == null ? null : Number(r.rate_from_usd), photos: r.photos ?? [],
  status: r.status, paused: r.paused, createdAt: new Date(r.created_at).getTime(),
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

/** Published models, newest first. */
export async function listModels(): Promise<Model[]> {
  const rows = check(await sb().from('models').select(COLS).eq('status', 'published').eq('paused', false).order('created_at', { ascending: false }).limit(300));
  return (rows as unknown as Row[]).map(toModel);
}

export async function getModel(id: string): Promise<Model | null> {
  const row = check(await sb().from('models').select(COLS).eq('id', id).maybeSingle());
  return row ? toModel(row as unknown as Row) : null;
}

export async function myModel(): Promise<Model | null> {
  const uid = await myUid();
  const row = check(await sb().from('models').select(COLS).eq('owner_id', uid).maybeSingle());
  return row ? toModel(row as unknown as Row) : null;
}

/** The model's WhatsApp number, digits only (logged, daily limit). */
export async function modelContact(id: string): Promise<string> {
  const { data, error } = await sb().rpc('model_contact', { p_id: id });
  if (error) throw new Error(error.message);
  return String(data).replace(/^\+/, '');
}

export type ModelInput = {
  name: string; about: string; types: ModelType[]; gender: ModelGender; birthYear: number; heightCm: number | null;
  experience: ModelExperience; region: string; instagram: string; rateFromUsd: number | null; whatsapp: string; paused: boolean;
  /** Local file (new) or an https address (kept). */
  photo: string | null;
  photos: string[];
};

const isRemote = (u: string) => /^https:\/\//.test(u);

/** Creates or updates my model page. A new page (or new photos) waits for an admin. */
export async function saveModel(m: ModelInput, existing: Model | null, onUploaded?: (photo: string | null, photos: string[]) => void): Promise<void> {
  const uid = await myUid();
  const stamp = Date.now().toString(36);
  const photo = m.photo == null ? null : isRemote(m.photo) ? m.photo : (await uploadPhoto('portfolio', uid, `model-main-${stamp}`, m.photo)).url;
  const photos = await Promise.all(
    m.photos.slice(0, MODEL_MAX_PHOTOS).map(async (u, i) => (isRemote(u) ? u : (await uploadPhoto('portfolio', uid, `model-${stamp}-${i}`, u)).url)),
  );
  // Owner (30 Dec 2026): uploaded photos are handed back, so they are kept even if the save below fails.
  onUploaded?.(photo, photos);
  const row = {
    name: m.name.trim(), about: m.about.trim() || null, types: m.types, gender: m.gender, birth_year: m.birthYear,
    height_cm: m.heightCm, experience: m.experience, region: m.region || null,
    instagram: m.instagram.replace(/^@/, '').trim() || null, rate_from_usd: m.rateFromUsd, whatsapp: m.whatsapp,
    adult_confirmed: true, paused: m.paused, photo_url: photo, photos,
  };
  if (existing) check(await sb().from('models').update(row).eq('id', existing.id));
  else check(await sb().from('models').insert(row));
}

export async function deleteMyModel(id: string) {
  check(await sb().from('models').delete().eq('id', id));
}

/** Admin: pages by status, oldest first. */
export async function adminModels(status: ModelStatus): Promise<Model[]> {
  const rows = check(await sb().from('models').select(COLS).eq('status', status).order('created_at').limit(200));
  return (rows as unknown as Row[]).map(toModel);
}

export async function reviewModel(id: string, approve: boolean) {
  const { error } = await sb().rpc('review_model', { p_id: id, p_approve: approve });
  if (error) throw new Error(error.message);
}

export const modelErrorKey = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes('MODEL_VERIFY')) return 'gear.err_verify';
  if (m.includes('MODEL_UNDER_18') || m.includes('adult_confirmed')) return 'model.err_age';
  if (m.includes('duplicate key')) return 'model.err_one_page';
  if (m.includes('SIGN_IN_REQUIRED')) return 'c_contact.sign_in_required';
  if (m.includes('CONTACT_LIMIT')) return 'c_contact.limit';
  if (m.includes('BLOCKED')) return 'c_contact.blocked';
  if (m.includes('NOT_FOUND')) return 'model.not_found';
  if (/network|fetch/i.test(m)) return 'c_contact.offline';
  return 'model.failed';
};
