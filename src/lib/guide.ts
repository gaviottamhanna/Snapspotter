/**
 * Photo guide (owner, 9 Dec 2026): photography tips, photo spots in Lebanon and the world,
 * international competitions and the stories behind photos. Admins write the articles (with an AI
 * draft from the story-draft function); everyone reads the published ones. Table: public.stories.
 */
import { backendEnabled, sb } from './supabase';
import { uploadPhoto } from './upload';

export const GUIDE_KINDS = ['tip', 'place', 'competition', 'story', 'spotlight'] as const;
export type GuideKind = (typeof GUIDE_KINDS)[number];
export type Article = {
  id: string; kind: GuideKind; titleEn: string; titleAr: string; bodyEn: string; bodyAr: string;
  country: string | null; coverUrl: string | null; coverCredit: string | null; linkUrl: string | null;
  deadline: string | null; status: 'draft' | 'published'; publishedAt: number | null;
};
export type ArticleInput = Omit<Article, 'id' | 'publishedAt'> & { id?: string };

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
type Row = {
  id: string; kind: GuideKind; title_en: string; title_ar: string; body_en: string; body_ar: string; country: string | null;
  cover_url: string | null; cover_credit: string | null; link_url: string | null; deadline: string | null;
  status: 'draft' | 'published'; published_at: string | null;
};
const articleOf = (r: Row): Article => ({
  id: r.id, kind: r.kind, titleEn: r.title_en, titleAr: r.title_ar, bodyEn: r.body_en, bodyAr: r.body_ar, country: r.country,
  coverUrl: r.cover_url, coverCredit: r.cover_credit, linkUrl: r.link_url, deadline: r.deadline, status: r.status,
  publishedAt: r.published_at ? new Date(r.published_at).getTime() : null,
});
const COLS = 'id,kind,title_en,title_ar,body_en,body_ar,country,cover_url,cover_credit,link_url,deadline,status,published_at';

/** Published articles, newest first. Admins also get drafts with all=true. */
export async function listArticles(all = false): Promise<Article[]> {
  if (!backendEnabled) return [];
  let q = sb().from('stories').select(COLS);
  if (!all) q = q.eq('status', 'published');
  const rows = check(await q.order('published_at', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false }).limit(100));
  return (rows as Row[]).map(articleOf);
}

export async function getArticle(id: string): Promise<Article | null> {
  const rows = check(await sb().from('stories').select(COLS).eq('id', id).limit(1));
  return (rows as Row[])[0] ? articleOf((rows as Row[])[0]) : null;
}

const clean = (s: string | null) => (s && s.trim() ? s.trim() : null);

export async function saveArticle(a: ArticleInput): Promise<string> {
  const row = {
    kind: a.kind, title_en: a.titleEn.trim(), title_ar: a.titleAr.trim(), body_en: a.bodyEn.trim(), body_ar: a.bodyAr.trim(),
    country: clean(a.country), cover_url: clean(a.coverUrl), cover_credit: clean(a.coverCredit), link_url: clean(a.linkUrl),
    deadline: clean(a.deadline), status: a.status,
  };
  if (a.id) {
    check(await sb().from('stories').update(row).eq('id', a.id));
    return a.id;
  }
  const r = check(await sb().from('stories').insert(row).select('id').single()) as { id: string };
  return r.id;
}

export async function deleteArticle(id: string) {
  check(await sb().from('stories').delete().eq('id', id));
}

export async function uploadCover(uid: string, uri: string): Promise<string> {
  const up = await uploadPhoto('places', uid, `guide-${Date.now().toString(36)}`, uri);
  return up.url;
}

export type Draft = { title_en: string; body_en: string; title_ar: string; body_ar: string; link_url: string | null };

/** An AI first draft for the admin to check and edit (story-draft function). */
export async function draftArticle(topic: string, kind: GuideKind): Promise<Draft> {
  const { data, error } = await sb().functions.invoke('story-draft', { body: { topic, kind } });
  if (error) {
    let code = 'AI_FAILED';
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) code = body.error;
    } catch { /* keep AI_FAILED */ }
    throw new Error(code);
  }
  return data as Draft;
}

export const draftErrorKey = (e: unknown) => {
  const m = e instanceof Error ? e.message : '';
  return ({ AI_NOT_CONFIGURED: 'guide.ai_not_configured', AI_BUSY: 'guide.ai_busy', AI_REFUSED: 'guide.ai_refused' } as Record<string, string>)[m] ?? 'guide.ai_failed';
};

export const daysLeft = (deadline: string | null) => {
  if (!deadline) return null;
  return Math.ceil((new Date(deadline + 'T23:59:59').getTime() - Date.now()) / 86400e3);
};
