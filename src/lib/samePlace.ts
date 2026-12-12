import { normalize } from './searchText';

/**
 * Owner (12 Dec 2026): when someone adds a place that is already on SnapSpotter, show them that
 * listing so they can claim it (it becomes theirs) instead of making a second copy.
 */

/** Words that say what kind of place it is, not which one: they alone don't make two names the same. */
const COMMON = new Set(
  ('the of and a an in at on al el de la le du des by bel b w lebanon liban lebanese ' +
    'villa house home beit bayt rooftop roof beach plage resort hotel studio apartment loft garden ' +
    'nature reserve forest museum castle citadel palace old new souk street square village city ' +
    'river lake valley mountain mountains cedar cedars temple ruins port marina yacht monastery church ' +
    'دير بيت قصر قلعه متحف سوق محميه شاطي فيلا ال').split(' '),
);

const words = (s: string) => normalize(s).split(' ').filter((w) => w.length > 1 && !COMMON.has(w));

/** Metres between two points. */
function metres(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const r = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

type Candidate = { id: string; name: string; nameAr?: string; coords?: { latitude: number; longitude: number } };

/**
 * Places that look like the one being added: the same distinctive name words (half or more of
 * them), or a pin within 150 m. At most `max`, the closest names first.
 */
export function samePlaces<T extends Candidate>(
  name: string,
  pin: { latitude: number; longitude: number } | null,
  places: T[],
  max = 3,
): T[] {
  const mine = new Set(words(name));
  const scored: { p: T; s: number }[] = [];
  for (const p of places) {
    let s = 0;
    if (mine.size) {
      for (const label of [p.name, p.nameAr ?? '']) {
        const theirs = new Set(words(label));
        if (!theirs.size) continue;
        let shared = 0;
        for (const w of mine) if (theirs.has(w)) shared++;
        if (shared && shared * 2 >= Math.min(mine.size, theirs.size)) s = Math.max(s, shared / Math.max(mine.size, theirs.size));
      }
    }
    if (pin && p.coords && metres(pin, p.coords) <= 150) s = Math.max(s, 0.9);
    if (s > 0) scored.push({ p, s });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, max).map((e) => e.p);
}
