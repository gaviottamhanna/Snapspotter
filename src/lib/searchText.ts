/**
 * Search text helpers: the same spelling rules for what people type and what we search in,
 * and other names (English spellings, Arabic, colloquial words) for regions and common words.
 * The fuller version, with fuzzy matching and aliases admins can edit, is PLAN.md Section 9.
 */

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
    .trim();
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

/** normalized alias → data word, longest first so "البقاع الغربي" wins over "البقاع". */
const PHRASES: [string, string][] = Object.entries(ALIASES)
  .flatMap(([to, names]) => names.map((n) => [normalize(n), to] as [string, string]))
  .sort((a, b) => b[0].length - a[0].length);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PHRASE_RE = PHRASES.map(([from, to]) => [new RegExp(`(^| )${escape(from)}(?= |$)`, 'gu'), to] as const);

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

/** True when every word of the query (in one of its spellings) is somewhere in the text. */
export function matchesQuery(haystack: string, q: string, always: (term: string) => boolean = () => false): boolean {
  const h = normalize(haystack);
  return searchTerms(q).every((alts) => alts.some((a) => h.includes(a) || always(a)));
}
