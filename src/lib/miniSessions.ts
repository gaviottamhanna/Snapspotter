/**
 * Mini sessions (owner, 13 Dec 2026): short sessions on a set day announced by a photographer or
 * studio. Clients book on WhatsApp; the pro marks the spots taken. Rules are checked again by the
 * database (20261213000300_mini_sessions.sql).
 */
import type { ProKind } from './plans';
import { pageId } from './remote';
import { sb } from './supabase';
import { beirutToday } from './miniSessionRules';

export { beirutToday, checkMiniSession, spotsLeft } from './miniSessionRules';

export type MiniSession = {
  id: string;
  pageKind: ProKind;
  pageId: string;
  title: string;
  location: string;
  /** YYYY-MM-DD (Beirut). */
  date: string;
  timeNote: string | null;
  durationMin: number;
  priceUsd: number | null;
  slots: number;
  slotsTaken: number;
  notes: string | null;
};

export type MiniSessionInput = Omit<MiniSession, 'id' | 'pageKind' | 'pageId' | 'slotsTaken'>;

type Row = {
  id: string; page_kind: ProKind; page_id: string; title: string; location: string; session_date: string; time_note: string | null;
  duration_min: number; price_usd: number | string | null; slots: number; slots_taken: number; notes: string | null;
};
const COLS = 'id,page_kind,page_id,title,location,session_date,time_note,duration_min,price_usd,slots,slots_taken,notes';
const of = (r: Row): MiniSession => ({
  id: r.id, pageKind: r.page_kind, pageId: r.page_id, title: r.title, location: r.location, date: r.session_date, timeNote: r.time_note,
  durationMin: r.duration_min, priceUsd: r.price_usd == null ? null : Number(r.price_usd), slots: r.slots, slotsTaken: r.slots_taken, notes: r.notes,
});
function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** Upcoming sessions of live pages, soonest first (all pages, or one page). */
export async function upcomingMiniSessions(page?: { kind: ProKind; id: string }): Promise<MiniSession[]> {
  let q = sb().from('mini_sessions').select(COLS).gte('session_date', beirutToday()).order('session_date').order('created_at').limit(100);
  if (page) q = q.eq('page_kind', page.kind).eq('page_id', page.id);
  return (check(await q) as Row[]).map(of);
}

export async function myMiniSessions(kind: ProKind, uid: string): Promise<MiniSession[]> {
  const rows = check(await sb().from('mini_sessions').select(COLS).eq('page_kind', kind).eq('page_id', pageId(kind, uid)).order('session_date', { ascending: false }));
  return (rows as Row[]).map(of);
}

export async function saveMiniSession(kind: ProKind, uid: string, v: MiniSessionInput, id?: string): Promise<void> {
  const row = {
    title: v.title.trim(), location: v.location.trim(), session_date: v.date, time_note: v.timeNote?.trim() || null,
    duration_min: v.durationMin, price_usd: v.priceUsd, slots: v.slots, notes: v.notes?.trim() || null,
  };
  if (id) check(await sb().from('mini_sessions').update(row).eq('id', id));
  else check(await sb().from('mini_sessions').insert({ ...row, page_kind: kind, page_id: pageId(kind, uid) }));
}

export async function setSpotsTaken(id: string, taken: number): Promise<void> {
  check(await sb().from('mini_sessions').update({ slots_taken: taken }).eq('id', id));
}

export async function deleteMiniSession(id: string): Promise<void> {
  check(await sb().from('mini_sessions').delete().eq('id', id));
}

export function miniErrorKey(e: unknown): string {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  for (const k of ['BAD_DATE', 'TOO_MANY_SESSIONS', 'ACCOUNT_SUSPENDED']) if (m.includes(k)) return `mini.err_${k.toLowerCase()}`;
  if (/row-level security/i.test(m)) return 'mini.err_not_allowed';
  return '';
}

