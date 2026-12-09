/**
 * Stories like Instagram (owner, 9 Dec 2026): photographers, studios and influencers post a photo
 * that disappears after 24 hours. The database (20261209001000_pro_stories.sql) checks who can post
 * and how many a day (story_limit).
 */
import { pageId } from './remote';
import { backendEnabled, sb } from './supabase';
import { uploadPhoto } from './upload';

export type StoryKind = 'photographer' | 'studio' | 'creator';
export type StoryPage = { kind: StoryKind; id: string; name: string; avatar: string | null; count: number; latest: number };
export type Story = { id: string; kind: StoryKind; pageId: string; url: string; caption: string | null; createdAt: number; expiresAt: number; views?: number };
export type StoryViewer = { id: string; name: string; avatar: string | null; seenAt: number };

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

type Row = { id: string; page_kind: StoryKind; page_id: string; url: string; caption: string | null; created_at: string; expires_at: string; pro_story_views?: { count: number }[] };
const storyOf = (r: Row): Story => ({
  id: r.id, kind: r.page_kind, pageId: r.page_id, url: r.url, caption: r.caption,
  createdAt: new Date(r.created_at).getTime(), expiresAt: new Date(r.expires_at).getTime(),
  views: r.pro_story_views?.[0]?.count,
});
const COLS = 'id,page_kind,page_id,url,caption,created_at,expires_at';

/** Pages with a live story, newest first (the circles at the top of Explore). */
export async function liveStoryPages(): Promise<StoryPage[]> {
  if (!backendEnabled) return [];
  const rows = check(await sb().rpc('live_story_pages')) as { page_kind: StoryKind; page_id: string; name: string; avatar_url: string | null; stories: number; latest: string }[];
  return rows.map((r) => ({ kind: r.page_kind, id: r.page_id, name: r.name, avatar: r.avatar_url, count: r.stories, latest: new Date(r.latest).getTime() }));
}

/** A page's live stories, oldest first (the order they are watched in). */
export async function pageStories(kind: StoryKind, id: string): Promise<Story[]> {
  const rows = check(await sb().from('pro_stories').select(COLS).eq('page_kind', kind).eq('page_id', id)
    .gt('expires_at', new Date().toISOString()).eq('hidden', false).order('created_at'));
  return (rows as Row[]).map(storyOf);
}

/** My stories of the last 24 hours for one of my pages, with the day's limit. */
export async function myStories(kind: StoryKind, uid: string): Promise<{ stories: Story[]; limit: number }> {
  const id = pageId(kind, uid);
  const [rows, limit] = await Promise.all([
    sb().from('pro_stories').select(`${COLS},pro_story_views(count)`).eq('page_kind', kind).eq('page_id', id)
      .gt('created_at', new Date(Date.now() - 24 * 3600e3).toISOString()).order('created_at', { ascending: false }),
    sb().rpc('story_limit', { p_kind: kind, p_id: id }),
  ]);
  return { stories: (check(rows) as Row[]).map(storyOf), limit: Number(check(limit)) || 1 };
}

export async function postStory(uid: string, kind: StoryKind, uri: string, caption: string) {
  const sid = `story-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const up = await uploadPhoto('portfolio', uid, sid, uri);
  check(await sb().from('pro_stories').insert({
    page_kind: kind, page_id: pageId(kind, uid), url: up.url, thumb_url: up.thumbUrl, caption: caption.trim() || null,
  }));
}

export async function deleteStory(id: string) {
  check(await sb().from('pro_stories').delete().eq('id', id));
}

/** The pages the viewer moves through (set by the circles before opening it). */
let queue: StoryPage[] = [];
export const setStoryQueue = (pages: StoryPage[]) => { queue = pages; };
export const storyQueue = () => queue;

/** Pages whose stories I watched to the end, and when (the circle turns grey until a newer one). */
const seen = new Map<string, number>();
export const markSeen = (p: { kind: StoryKind; id: string }, at: number) => seen.set(`${p.kind}:${p.id}`, at);
export const isSeen = (p: StoryPage) => (seen.get(`${p.kind}:${p.id}`) ?? 0) >= p.latest;

export const storyErrorKey = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes('STORY_LIMIT')) return 'pro_stories.limit_reached';
  if (/network|fetch/i.test(m)) return 'pro_stories.offline';
  return 'pro_stories.failed';
};

/** Seen by me (signed in, not my own story): counted once on the server. */
const sent = new Set<string>();
export function seeStory(id: string) {
  if (sent.has(id)) return;
  sent.add(id);
  void sb().rpc('see_story', { p_story: id }).then(({ error }) => { if (error) sent.delete(id); });
}

/** Who watched one of my stories, newest first. */
export async function storyViewers(id: string): Promise<StoryViewer[]> {
  const rows = check(await sb().rpc('story_viewers', { p_story: id })) as { viewer_id: string; name: string; avatar_url: string | null; seen_at: string }[];
  return rows.map((r) => ({ id: r.viewer_id, name: r.name, avatar: r.avatar_url, seenAt: new Date(r.seen_at).getTime() }));
}

const MY_IDS: Record<StoryKind, string> = { photographer: 'me-photographer', studio: 'me-studio', creator: 'me-creator' };
/** The page's screen. My own pages are known in the app under their "me-…" ids. */
export const pageHref = (kind: StoryKind, id: string, uid?: string | null) =>
  `/${kind}/${uid && id === pageId(kind, uid) ? MY_IDS[kind] : id}`;
