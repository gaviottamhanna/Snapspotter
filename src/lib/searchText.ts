/**
 * Search text helpers: the same spelling rules for what people type and what we search in,
 * and other names (English spellings, Arabic, colloquial words) for regions and common words.
 * Arabizi (3anjar, 7amra, ba3albek) is read as Latin letters; small spelling mistakes still match
 * (trigram similarity, like Postgres pg_trgm on the server); admins add more names (setExtraAliases).
 */

/** Arabizi digits inside a Latin word: 3 (ع) and 2 (ء) are dropped, 7 → h, 5 → kh, 8 → gh. */
const ARABIZI: Record<string, string> = { '2': '', '3': '', '7': 'h', '5': 'kh', '8': 'gh' };
const arabizi = (word: string) => (/[a-z]/.test(word) && /[23578]/.test(word) ? word.replace(/[23578]/g, (d) => ARABIZI[d]) : word);

/** Lowercase, no accents or Arabic vowel marks, أ/إ/آ → ا, ة → ه, ى → ي, punctuation → space. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // Latin accents
    .replace(/[ً-ٰٟـ]/g, '') // Arabic vowel marks and tatweel
    .replace(/[⁦-⁩‎‏؜]/g, '') // direction marks
    .toLowerCase()
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(' ')
    .map(arabizi)
    .join(' ');
}

/**
 * Other names → the word used in the data (English, lowercase). The data side also carries the
 * Arabic labels, so Arabic names match on their own; these cover other spellings and short forms.
 */
const ALIASES: Record<string, string[]> = {
  // Regions (PLAN.md Section 8 list)
  beirut: ['beyrouth', 'bayrut', 'بيروت'],
  'mount lebanon': ['jabal lebnan', 'mont liban', 'جبل لبنان'],
  metn: ['matn', 'el metn', 'المتن', 'متن'],
  keserwan: ['kesrouan', 'kesrwan', 'kisrawan', 'كسروان'],
  jounieh: ['jouniyeh', 'junieh', 'جونيه', 'جونية'],
  byblos: ['jbeil', 'jbail', 'jubayl', 'جبيل'],
  chouf: ['shouf', 'el chouf', 'الشوف', 'شوف'],
  aley: ['alay', 'aaley', 'عاليه'],
  baabda: ['بعبدا'],
  north: ['el shamal', 'الشمال', 'شمال'],
  batroun: ['batrun', 'البترون', 'بترون'],
  tripoli: ['trablos', 'trablous', 'tarablus', 'طرابلس'],
  koura: ['kura', 'el koura', 'الكوره', 'كوره'],
  bcharre: ['bsharri', 'bcharreh', 'bsharre', 'بشري'],
  'qadisha valley': ['qadisha', 'kadisha', 'wadi qadisha', 'وادي قاديشا', 'قاديشا', 'وادي قنوبين'],
  ehden: ['اهدن'],
  zgharta: ['zghorta', 'زغرتا'],
  tannourine: ['tannourin', 'tanourine', 'tannurin', 'تنورين'],
  akkar: ['3akkar', 'عكار'],
  bekaa: ['beqaa', 'bekaa valley', 'bika', 'البقاع', 'بقاع'],
  zahle: ['zahleh', 'زحله'],
  rashaya: ['rachaya', 'rashaiya', 'راشيا'],
  'west bekaa': ['west beqaa', 'البقاع الغربي'],
  baalbek: ['ba3albek', 'baalbeck', 'بعلبك'],
  hermel: ['el hermel', 'الهرمل', 'هرمل'],
  south: ['el janoub', 'الجنوب', 'جنوب'],
  saida: ['sidon', 'sayda', 'صيدا'],
  jezzine: ['jezine', 'jazzine', 'جزين'],
  tyre: ['sour', 'sur', 'صور'],
  nabatieh: ['nabatiyeh', 'nabatiye', 'el nabatieh', 'النبطيه', 'نبطيه'],
  // Common words
  rooftop: ['روفتوب', 'سطح'],
  beach: ['بحر', 'شط', 'شاطئ', 'plage'],
  wedding: ['عرس', 'زفاف', 'زواج', '3ers'],
  newborn: ['مولود', 'حديثي الولاده'],
  studio: ['ستوديو', 'استوديو', 'استديو'],
  photographer: ['مصور', 'مصوره', 'photographe'],
  sunset: ['غروب', 'مغيب'],
  mountain: ['جبل', 'جبال'],
};

/** The built-in list as (alias, data word) pairs, also used to fill the database table. */
export const BUILT_IN_ALIASES: { alias: string; target: string }[] = Object.entries(ALIASES).flatMap(([target, names]) =>
  names.map((alias) => ({ alias, target })),
);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let PHRASE_RE: (readonly [RegExp, string])[] = [];

/** Rebuild the alias list: built-in plus the ones admins added. Longest first so "البقاع الغربي" wins over "البقاع". */
export function setExtraAliases(extra: { alias: string; target: string }[]) {
  const seen = new Set<string>();
  PHRASE_RE = [...BUILT_IN_ALIASES, ...extra]
    .map(({ alias, target }) => [normalize(alias), target] as [string, string])
    .filter(([from, to]) => from && to && !seen.has(from) && (seen.add(from), true))
    .sort((a, b) => b[0].length - a[0].length)
    .map(([from, to]) => [new RegExp(`(^| )${escape(from)}(?= |$)`, 'gu'), to] as const);
}
setExtraAliases([]);

/**
 * The words to look for, each with the spellings that count: what was typed (normalized) and,
 * for another name, the data word too. "جبيل" → [["جبيل", "byblos"]]; "west beqaa" → [["west beqaa", "west bekaa"]].
 */
export function searchTerms(q: string): string[][] {
  const found: [string, string][] = [];
  let s = normalize(q);
  for (const [re, to] of PHRASE_RE)
    s = s.replace(re, (m, lead: string) => {
      found.push([m.trim(), normalize(to)]);
      return `${lead}\u0001${found.length - 1}\u0001`;
    });
  return s
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const hit = /^\u0001(\d+)\u0001$/.exec(w);
      return hit ? found[Number(hit[1])] : [w];
    });
}

/** Trigrams the way pg_trgm makes them: the word padded with two spaces before and one after. */
function trigrams(word: string): Set<string> {
  const w = `  ${word} `;
  const out = new Set<string>();
  for (let i = 0; i + 3 <= w.length; i++) out.add(w.slice(i, i + 3));
  return out;
}

/** pg_trgm similarity of two words: shared trigrams / all trigrams (0..1). */
export function similarity(a: string, b: string): number {
  const ta = trigrams(a);
  const tb = trigrams(b);
  let shared = 0;
  for (const g of ta) if (tb.has(g)) shared++;
  return shared / (ta.size + tb.size - shared);
}

/** Close enough for a typo: words of 4+ letters, similarity at least 0.4 ("batroon" ~ "batroun"). */
export const FUZZY_LIMIT = 0.4;
const fuzzyHit = (term: string, words: string[]) =>
  term.length >= 4 && !term.includes(' ') && words.some((w) => w.length >= 3 && Math.abs(w.length - term.length) <= 3 && similarity(term, w) >= FUZZY_LIMIT);

/** True when every word of the query (in one of its spellings, or with a small typo) is in the text. */
export function matchesQuery(haystack: string, q: string, always: (term: string) => boolean = () => false): boolean {
  const h = normalize(haystack);
  let words: string[] | null = null;
  return searchTerms(q).every(
    (alts) => alts.some((a) => h.includes(a) || always(a)) || alts.some((a) => fuzzyHit(a, (words ??= h.split(' ')))),
  );
}
