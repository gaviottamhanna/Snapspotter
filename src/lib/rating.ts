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
