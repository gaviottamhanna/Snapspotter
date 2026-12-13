/**
 * Owner (13 Dec 2026): anyone can add photos to a place; admins accept or decline each one, and an
 * accepted photo shows under the sender's name. Database: 20261213000400_place_photo_submissions.sql.
 */
import { backendEnabled, sb } from './supabase';
import { removeStoredPhoto, uploadPhoto } from './upload';

export type PhotoSubmission = {
  id: string; placeId: string; placeName: string; userId: string; userName: string | null;
  url: string; thumbUrl: string | null; creditName: string; note: string | null; status: 'pending' | 'approved' | 'declined'; createdAt: number;
};

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** Upload my photo and send it for review. */
export async function submitPlacePhoto(uid: string, placeId: string, uri: string, creditName: string, note: string) {
  const id = `community-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const up = await uploadPhoto('places', uid, id, uri);
  const r = await sb().from('place_photo_submissions').insert({
    place_id: placeId, url: up.url, thumb_url: up.thumbUrl, storage_path: up.path,
    credit_name: creditName.trim(), note: note.trim() || null, rights_confirmed: true,
  });
  if (r.error) {
    await removeStoredPhoto('places', up.path).catch(() => null);
    throw new Error(r.error.message);
  }
}

/** My photos for one place that are still waiting for review. */
export async function myPendingPlacePhotos(placeId: string): Promise<number> {
  if (!backendEnabled) return 0;
  const r = await sb().from('place_photo_submissions').select('id', { count: 'exact', head: true }).eq('place_id', placeId).eq('status', 'pending');
  return r.count ?? 0;
}

type Row = { id: string; place_id: string; place_name: string; user_id: string; user_name: string | null; url: string; thumb_url: string | null; credit_name: string; note: string | null; status: PhotoSubmission['status']; created_at: string };

/** Admin: submissions with one status (pending first). */
export async function adminPlacePhotos(status: PhotoSubmission['status'] = 'pending'): Promise<PhotoSubmission[]> {
  const rows = check(await sb().rpc('admin_place_photo_submissions', { p_status: status })) as Row[];
  return rows.map((r) => ({
    id: r.id, placeId: r.place_id, placeName: r.place_name, userId: r.user_id, userName: r.user_name, url: r.url, thumbUrl: r.thumb_url,
    creditName: r.credit_name, note: r.note, status: r.status, createdAt: new Date(r.created_at).getTime(),
  }));
}

export async function reviewPlacePhoto(id: string, approve: boolean) {
  check(await sb().rpc('review_place_photo', { p_id: id, p_approve: approve }));
}

export const placePhotoErrorKey = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes('TOO_MANY_PHOTOS')) return 'place_photos.err_too_many';
  if (m.includes('ACCOUNT_SUSPENDED')) return 'place_photos.err_suspended';
  if (/network|fetch/i.test(m)) return 'place_photos.err_offline';
  return 'place_photos.err_failed';
};
