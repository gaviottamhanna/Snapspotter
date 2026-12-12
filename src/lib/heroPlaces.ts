/**
 * The places shown first when the app opens ("For you"), in this order: the ones with the most
 * striking photos. All are in Lebanon and their cover photos were checked by hand.
 */
export const HERO_PLACES = [
  'p2', 'o-baatara', 'p8', 'v-bcharre', 'p10', 'o-jeita', 'p12', 'o-sursock', 'v-faqra', 'o-byblos-citadel',
  'v-ehden', 'v-anjar', 'v-beiteddine', 'p9', 'o-national-museum', 'v-qadisha', 'o-moussa-castle', 'v-saidasouk',
  'p4', 'p6', 'o-tripoli-citadel', 'p3',
];

/** Hidden Gems row order: the strongest photos first. */
export const HERO_GEMS = ['p6', 'v-tannourine', 'p11', 'v-hasroun'];

/** Puts the listed ids first, in the list's order; the others keep their order after them. */
export function heroFirst<T extends { id: string }>(xs: T[], order: string[] = HERO_PLACES): T[] {
  const rank = new Map(order.map((id, i) => [id, i]));
  return xs
    .map((x, i) => ({ x, i, r: rank.get(x.id) ?? order.length }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((e) => e.x);
}
