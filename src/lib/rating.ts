/**
 * "Top rated" order: by average stars, but a page with few reviews counts as a bit closer to 3.5
 * (so one 5-star review does not beat fifty 4.8 reviews). Pages without reviews go last.
 * Keeps the original order when `on` is false.
 */
export function rankScore(r?: { average: number; count: number }) {
  if (!r?.count) return -1;
  const PRIOR = 3.5;
  const WEIGHT = 3;
  return (r.average * r.count + PRIOR * WEIGHT) / (r.count + WEIGHT);
}

export function sortByRating<T extends { rating?: { average: number; count: number } }>(on: boolean, xs: T[]): T[] {
  if (!on) return xs;
  return xs
    .map((x, i) => ({ x, i, s: rankScore(x.rating) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((e) => e.x);
}

/** Ranks higher: a Pro page (trial or paid), or a place featured right now. */
const promoted = (x: { pro?: boolean; featuredUntil?: number }, now: number) => !!x.pro || (x.featuredUntil ?? 0) > now;

/**
 * Top-of-search pages (photographer $40 plan) first, then Pro pages and featured places, then
 * the others, keeping the order within each group.
 */
export function proFirst<T extends { pro?: boolean; top?: boolean; featuredUntil?: number }>(xs: T[], now = Date.now()): T[] {
  return xs
    .map((x, i) => ({ x, i, p: (x.top ? 2 : 0) + Number(promoted(x, now)) }))
    .sort((a, b) => Number(b.p) - Number(a.p) || a.i - b.i)
    .map((e) => e.x);
}

/**
 * Owner (12 Dec 2026): pages without any photo go to the end of a list, keeping the order of the
 * rest (and of the photo-less ones among themselves).
 */
export function photosLast<T>(xs: T[], hasPhoto: (x: T) => boolean): T[] {
  return [...xs.filter(hasPhoto), ...xs.filter((x) => !hasPhoto(x))];
}

/** Owner (13 Dec 2026): influencers with the blue tick come first in the Influencers list. */
export function tickFirst<T extends { tick?: boolean }>(xs: T[]): T[] {
  return [...xs.filter((x) => x.tick), ...xs.filter((x) => !x.tick)];
}

/** A small stable hash (FNV-1a) of a string. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Featured spot: `count` items picked for the day, in an order that changes every day, so every
 * featured page gets its turn at the front. Same day → same pick on every phone.
 */
export function dailyPick<T extends { id: string }>(xs: T[], day: string, count: number): T[] {
  return [...xs].sort((a, b) => hash(day + a.id) - hash(day + b.id) || a.id.localeCompare(b.id)).slice(0, count);
}

/**
 * "Verified only" (owner, 22 Dec 2026): a page with a checked ID or a blue tick (Premium plan,
 * influencer tick) counts as verified; before, a blue-ticked studio disappeared from the list.
 */
export const isTrusted = (x: { verified?: boolean; premium?: boolean; tick?: boolean }) => !!(x.verified || x.premium || x.tick);
