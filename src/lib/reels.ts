/**
 * Reels on photographer and studio pages (owner's rules, 9 Dec 2026): links to Instagram,
 * TikTok or YouTube, as many as the page's plan allows (src/lib/plans.ts). No video files are
 * stored. The database checks the link and the limit again (page_reels, guard_reel).
 */
import { pageId, type ProKind } from './remote';
import { sb } from './supabase';

export type Reel = { id: string; url: string; published: boolean; position: number };

type ReelRow = { id: string; url: string; published: boolean; position: number };
const fromRow = (r: ReelRow): Reel => ({ id: r.id, url: r.url, published: r.published, position: r.position });

/** Reels shown on a page (published ones only, for visitors). */
export async function listReels(kind: ProKind, id: string): Promise<Reel[]> {
  const { data, error } = await sb()
    .from('page_reels')
    .select('id,url,published,position')
    .eq('page_kind', kind)
    .eq('page_id', id)
    .eq('published', true)
    .order('position');
  if (error) throw error;
  return (data as ReelRow[]).map(fromRow);
}

/** All my reels for one of my pages, drafts included. */
export async function listMyReels(kind: ProKind, uid: string): Promise<Reel[]> {
  const { data, error } = await sb()
    .from('page_reels')
    .select('id,url,published,position')
    .eq('page_kind', kind)
    .eq('page_id', pageId(kind, uid))
    .order('position');
  if (error) throw error;
  return (data as ReelRow[]).map(fromRow);
}

export async function addReel(kind: ProKind, uid: string, url: string, position: number) {
  const { error } = await sb().from('page_reels').insert({ page_kind: kind, page_id: pageId(kind, uid), url: url.trim(), position });
  if (error) throw error;
}

export async function setReelPublished(id: string, published: boolean) {
  const { error } = await sb().from('page_reels').update({ published }).eq('id', id);
  if (error) throw error;
}

export async function deleteReel(id: string) {
  const { error } = await sb().from('page_reels').delete().eq('id', id);
  if (error) throw error;
}
