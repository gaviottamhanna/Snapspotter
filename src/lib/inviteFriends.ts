/**
 * Invite a friend (owner, 13 Dec 2026): a photographer or studio shares their code; when the friend's
 * page goes live the inviter gets 100 points and the friend 50. Points buy a Featured spot on Explore
 * (200 = 7 days, 500 = 30 days). The database (20261213000200_invite_friends.sql) checks every rule.
 */
import type { ProKind } from './plans';
import { pageId } from './remote';
import { sb } from './supabase';

export const INVITER_POINTS = 100;
export const WELCOME_POINTS = 50;
export const BOOST_TIERS = [
  { points: 200, days: 7 },
  { points: 500, days: 30 },
] as const;

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export async function myInviteCode(): Promise<string> {
  return check(await sb().rpc('my_referral_code')) as string;
}

export type MyInvites = { invited: number; rewarded: number; usedCode: boolean };
export async function myInvites(): Promise<MyInvites> {
  const d = (check(await sb().rpc('my_referrals')) ?? {}) as { invited?: number; rewarded?: number; used_code?: boolean };
  return { invited: d.invited ?? 0, rewarded: d.rewarded ?? 0, usedCode: !!d.used_code };
}

/** Returns the inviter's name. */
export async function useInviteCode(code: string): Promise<string> {
  return check(await sb().rpc('use_referral_code', { p_code: code.trim() })) as string;
}

/** Featured on Explore with points; returns the end of the Featured time. */
export async function featureWithPoints(kind: ProKind, uid: string, points: number): Promise<number> {
  const until = check(await sb().rpc('redeem_boost', { p_kind: kind, p_page: pageId(kind, uid), p_points: points })) as string;
  return new Date(until).getTime();
}

export type Boost = { kind: string; id: string; until: number };
export async function boostedPages(): Promise<Boost[]> {
  const rows = check(await sb().from('boosted_pages').select('page_kind,page_id,featured_until')) as { page_kind: string; page_id: string; featured_until: string }[];
  return rows.map((r) => ({ kind: r.page_kind, id: r.page_id, until: new Date(r.featured_until).getTime() }));
}

export function inviteErrorKey(e: unknown): string {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  for (const k of ['CODE_NOT_FOUND', 'OWN_CODE', 'ALREADY_USED', 'TOO_LATE', 'NOT_ENOUGH_POINTS', 'PAGE_NOT_LIVE', 'ACCOUNT_SUSPENDED'])
    if (m.includes(k)) return `invite_friend.err_${k.toLowerCase()}`;
  return '';
}

/** Message sent with the share sheet / WhatsApp. */
export const inviteShareText = (code: string, message: (p: { code: string; link: string }) => string) =>
  message({ code, link: 'https://play.google.com/store/apps/details?id=com.gaviotta.snapspotter' });
