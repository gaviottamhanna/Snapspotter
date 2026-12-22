/**
 * The owner's business rules (9 Dec 2026, docs/owner-business-rules-2026-12-09.md).
 * The database enforces the same numbers (supabase/migrations/20261209000500_plans_v2.sql,
 * plan_limits); these copies let the app explain a limit before the server refuses it.
 */
import type { Subscription } from '../types';

export type ProKind = 'photographer' | 'studio';
export type Tier = 'starter' | 'plus' | 'premium';
export const TIERS: Tier[] = ['starter', 'plus', 'premium'];

/** Who a plan is for: film makers (a photographer page) and agencies pay studio prices (owner, 16 Dec 2026). */
export type PlanKind = ProKind | 'filmmaker' | 'agency';

/** Monthly price in USD. */
export const PLAN_PRICES: Record<PlanKind, Record<Tier, number>> = {
  photographer: { starter: 15, plus: 25, premium: 40 },
  studio: { starter: 25, plus: 35, premium: 50 },
  filmmaker: { starter: 25, plus: 35, premium: 50 },
  agency: { starter: 25, plus: 35, premium: 50 },
};

/** Agency work photos by plan; Premium has no practical limit (same rule as public.guard_agency_photos). */
export function agencyPhotoLimit(plan: Subscription['plan'], tier?: Tier | 'house' | null): number {
  if (plan === 'paid' && (tier === 'premium' || tier === 'house')) return 1000;
  if (plan === 'paid') return tier === 'plus' ? 25 : 15;
  return 6;
}

export const FREE_MONTHS = 2;
/** One-time price to sell photos during the free months. */
export const SELL_UNLOCK_PRICE = 10;
/** Price of posting one house / boat / place listing. */
export const LISTING_PRICE = 5;
/** Basic (no plan after the free months): the page stays up with this many photos. */
export const BASIC_PHOTO_LIMIT = 5;

export type Limits = { photos: number; reels: number; top: boolean };

export function planLimits(kind: ProKind, plan: Subscription['plan'], tier?: Tier | 'house' | null): Limits {
  // SnapSpotter's own pages (owner, 9 Dec 2026): everything, no practical limit.
  if (plan === 'paid' && tier === 'house') return { photos: 1000, reels: 100, top: true };
  // Owner (9 Dec 2026): the free months show 5 photos and 1 reel; more needs a plan.
  if (plan === 'trial') return { photos: 5, reels: 1, top: false };
  if (plan === 'basic') return { photos: BASIC_PHOTO_LIMIT, reels: 0, top: false };
  const t = (tier === 'house' ? 'premium' : tier) ?? 'starter';
  if (kind === 'photographer') {
    return { photos: { starter: 15, plus: 30, premium: 50 }[t], reels: { starter: 0, plus: 3, premium: 10 }[t], top: t === 'premium' };
  }
  return { photos: { starter: 15, plus: 25, premium: 60 }[t], reels: { starter: 1, plus: 5, premium: 15 }[t], top: false };
}

export const limitsOf = (kind: ProKind, s: Subscription) => planLimits(kind, s.plan, s.tier);

/**
 * Owner (12 Dec 2026): photos for sale at once. Starter 3, Plus 10, Premium unlimited (null);
 * free months with the $10 unlock 3. Same numbers as public.sale_limit in the database.
 */
export function saleLimit(s: Subscription): number | null {
  if (s.plan === 'paid') {
    const t = s.tier ?? 'starter';
    return t === 'premium' || t === 'house' ? null : t === 'plus' ? 10 : 3;
  }
  if (s.plan === 'trial' && s.sellingUnlocked) return 3;
  return 0;
}
export const tierSaleLimit = (tier: Tier): number | null => (tier === 'premium' ? null : tier === 'plus' ? 10 : 3);

/** Can this page sell photos now? (Admins always can: the server checks is_admin too.) */
export function canSellNow(s: Subscription, now = Date.now()) {
  if (s.plan === 'paid') return !s.periodEnd || s.periodEnd > now;
  if (s.plan === 'trial') return !!s.sellingUnlocked;
  return false;
}

/** Store product ids. Create them in Google Play Console / App Store Connect with these names. */
export const productId = {
  plan: (kind: PlanKind, tier: Tier) => `snapspotter_${kind}_${tier}`,
  // One-time products. "_once": the first ids (…_sell_unlock, …_listing_post) were made as subscriptions
  // by mistake in Play Console (12 Dec 2026) and Google never lets an id be used again.
  // The ids keep "sell_unlock" / "listing": the webhook and public.apply_store_purchase match on those.
  sellUnlock: (kind: ProKind) => `snapspotter_${kind}_sell_unlock_once`,
  listing: 'snapspotter_listing_post_once',
};

/** Links people may add as reels. Same rule as the database check on page_reels.url. */
export const REEL_URL = /^https:\/\/([a-z0-9-]+\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\/\S+$/i;

export function reelPlatform(url: string): 'instagram' | 'tiktok' | 'youtube' | null {
  const u = url.toLowerCase();
  if (u.includes('instagram.com')) return 'instagram';
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  return null;
}
