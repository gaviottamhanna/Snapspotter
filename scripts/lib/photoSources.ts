/**
 * Photo sources for scripts/import_place_photos.ts.
 *
 * Wikimedia Commons first (free licences only), then Unsplash and Pexels when Commons has
 * fewer than 3 good photos. Every candidate keeps what the credit line needs: author,
 * licence (+ link) and the page it came from.
 */
export type Source = 'wikimedia' | 'unsplash' | 'pexels';

export type Candidate = {
  source: Source;
  downloadUrl: string;
  sourceUrl: string;
  author: string;
  license: string;
  licenseUrl: string;
  width: number;
  height: number;
  title: string;
  /** Unsplash requires apps to call this when a photo is downloaded. */
  trackUrl?: string;
};

export const UA = 'SnapSpotterPhotoImport/1.0 (+https://snapspotter.app)';
export const MIN_WIDTH = 1200;

/* ------------------------------- licences -------------------------------- */

/**
 * Commons "LicenseShortName" → the label we show, or null when it is not one of:
 * CC0, CC BY, CC BY-SA (any version) or public domain. NC, ND and anything else are refused.
 */
export function normalizeLicense(short: string | undefined | null): string | null {
  if (!short) return null;
  const s = short.trim().replace(/\s+/g, ' ');
  const l = s.toLowerCase();
  if (/\b(nc|nd)\b|non-?commercial|no ?deriv|fair use|copyright/.test(l)) return null;
  if (/^(cc0|cc-zero|cc zero)/.test(l)) return 'CC0';
  if (/^(public domain|pd\b|pd-)/.test(l)) return 'Public domain';
  const m = /^cc[ -]by(-sa)?[ -]?(\d\.\d)?/i.exec(s);
  if (m) return `CC BY${m[1] ? '-SA' : ''}${m[2] ? ` ${m[2]}` : ''}`;
  return null;
}

/** Link to the licence text when Commons does not give one. */
export function defaultLicenseUrl(license: string): string {
  const m = /^CC BY(-SA)? (\d\.\d)$/.exec(license);
  if (m) return `https://creativecommons.org/licenses/by${m[1] ? '-sa' : ''}/${m[2]}/`;
  if (license === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  return '';
}

/** Commons metadata holds HTML ("<a href=…>Name</a>"); keep the text. */
export function stripHtml(html: string | undefined | null): string {
  return (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ------------------------------ what to skip ------------------------------ */

/** Maps, logos, drawings, plans, flags, coats of arms, old prints and scans. */
const NOT_A_PHOTO =
  /\b(map|karte|carte|plan|logo|icon|drawing|sketch|diagram|chart|coat of arms|emblem|flag|seal|engraving|lithograph|etching|illustration|painting|postcard|scan|scanned|stamp|banknote|coin|document|manuscript|poster|svg|panorama sketch)s?\b/i;

/** Photos where people are the main subject. */
const PEOPLE =
  /\b(portrait|selfie|people|person|man|men|woman|women|girl|girls|boy|boys|child|children|kid|kids|bride|groom|wedding|couple|family|crowd|protest|demonstration|politician|president|minister|patriarch|actor|actress|singer|footballer|player|team|soldier|soldiers|army|military|checkpoint)s?\b/i;

/** Before 1980: almost always an old scan or a historical photo, not how the place looks now. */
function isOld(dateText: string | undefined): boolean {
  const year = Number(/\b(1[89]\d{2}|19[0-7]\d)\b/.exec(stripHtml(dateText))?.[1]);
  return Number.isFinite(year) && year > 0 && year < 1980;
}

export function skipReason(text: string, date?: string): string | null {
  if (NOT_A_PHOTO.test(text)) return 'not a photo';
  if (PEOPLE.test(text)) return 'people are the subject';
  if (isOld(date)) return 'old photo';
  return null;
}

/* -------------------------------- Commons -------------------------------- */

export type CommonsPage = {
  title: string;
  imageinfo?: {
    url: string;
    thumburl?: string;
    descriptionurl: string;
    width: number;
    height: number;
    mime?: string;
    extmetadata?: Record<string, { value: string }>;
  }[];
};

/** Turn a Commons API answer into candidates, dropping unusable licences, small files and non-photos. */
export function commonsCandidates(pages: CommonsPage[]): Candidate[] {
  const out: Candidate[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || ii.width < MIN_WIDTH) continue;
    if (ii.mime ? !/^image\/(jpeg|png|webp)$/.test(ii.mime) : !/\.(jpe?g|png|webp)$/i.test(ii.url)) continue;
    const meta = ii.extmetadata ?? {};
    const license = normalizeLicense(meta.LicenseShortName?.value);
    if (!license) continue;
    const about = [p.title, stripHtml(meta.ImageDescription?.value), stripHtml(meta.ObjectName?.value), meta.Categories?.value ?? ''].join(' | ');
    if (skipReason(about, meta.DateTimeOriginal?.value)) continue;
    out.push({
      source: 'wikimedia',
      downloadUrl: ii.thumburl ?? ii.url,
      sourceUrl: ii.descriptionurl,
      author: stripHtml(meta.Artist?.value) || stripHtml(meta.Credit?.value) || 'Unknown author',
      license,
      licenseUrl: meta.LicenseUrl?.value || defaultLicenseUrl(license),
      width: ii.width,
      height: ii.height,
      title: p.title.replace(/^File:/, ''),
    });
  }
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * fetch that waits and tries again when a site says "too many requests" (429) or is busy (503),
 * as Wikimedia asks of scripts. Waits Retry-After (at most 15 s) when given, else 5 then 10 seconds.
 */
export async function politeFetch(url: string, init: RequestInit = {}, tries = 3): Promise<Response> {
  for (let i = 0; ; i++) {
    // Give up on one request after 30 seconds instead of waiting forever.
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
    if ((res.status !== 429 && res.status !== 503) || i >= tries - 1) return res;
    // Never wait long for one retry: after a few tries the photo is skipped instead.
    const after = Math.min(Number(res.headers.get('retry-after')) || 0, 15);
    console.warn(`   ${new URL(url).host} is busy (${res.status}), waiting…`);
    await sleep(after > 0 ? after * 1000 : 5000 * (i + 1));
  }
}

async function getJson(url: string, headers: Record<string, string> = {}) {
  const res = await politeFetch(url, { headers: { 'User-Agent': UA, ...headers } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} from ${new URL(url).host}`);
  return res.json();
}

export async function searchCommons(term: string, limit = 20): Promise<Candidate[]> {
  const q = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: term,
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|size|mime',
    // 1920 is one of Wikimedia's standard sizes: already made and cached, so far fewer refusals.
    iiurlwidth: '1920',
    format: 'json',
  });
  const json = await getJson(`https://commons.wikimedia.org/w/api.php?${q}`);
  return commonsCandidates(Object.values(json.query?.pages ?? {}) as CommonsPage[]);
}

/* ---------------------------- Unsplash, Pexels ---------------------------- */

type UnsplashPhoto = {
  width: number;
  height: number;
  alt_description?: string | null;
  description?: string | null;
  urls: { raw: string };
  links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
};

export function unsplashCandidates(results: UnsplashPhoto[]): Candidate[] {
  return results
    .filter((p) => p.width >= MIN_WIDTH && !skipReason(`${p.alt_description ?? ''} ${p.description ?? ''}`))
    .map((p) => ({
      source: 'unsplash' as const,
      downloadUrl: `${p.urls.raw}&w=1600&fm=jpg&q=85`,
      // Unsplash attribution: "Photo by <name> on Unsplash", both linked, with UTM tags.
      sourceUrl: `${p.links.html}?utm_source=snapspotter&utm_medium=referral`,
      author: p.user.name,
      license: 'Unsplash License',
      licenseUrl: 'https://unsplash.com/license',
      width: p.width,
      height: p.height,
      title: p.alt_description ?? '',
      trackUrl: p.links.download_location,
    }));
}

export async function searchUnsplash(term: string, key: string, limit = 15): Promise<Candidate[]> {
  const q = new URLSearchParams({ query: term, per_page: String(limit), orientation: 'landscape', content_filter: 'high' });
  const json = await getJson(`https://api.unsplash.com/search/photos?${q}`, { Authorization: `Client-ID ${key}` });
  return unsplashCandidates(json.results ?? []);
}

type PexelsPhoto = { width: number; height: number; alt?: string; url: string; photographer: string; src: { large2x?: string; original: string } };

export function pexelsCandidates(photos: PexelsPhoto[]): Candidate[] {
  return photos
    .filter((p) => p.width >= MIN_WIDTH && !skipReason(p.alt ?? ''))
    .map((p) => ({
      source: 'pexels' as const,
      downloadUrl: p.src.large2x ?? p.src.original,
      sourceUrl: p.url,
      author: p.photographer,
      license: 'Pexels License',
      licenseUrl: 'https://www.pexels.com/license/',
      width: p.width,
      height: p.height,
      title: p.alt ?? '',
    }));
}

export async function searchPexels(term: string, key: string, limit = 15): Promise<Candidate[]> {
  const q = new URLSearchParams({ query: term, per_page: String(limit), orientation: 'landscape' });
  const json = await getJson(`https://api.pexels.com/v1/search?${q}`, { Authorization: key });
  return pexelsCandidates(json.photos ?? []);
}

/* --------------------------------- helpers -------------------------------- */

/** Keep the first copy of each source page, in the order the sources were searched. */
export function dedupe(list: Candidate[], already: Set<string> = new Set()): Candidate[] {
  const seen = new Set(already);
  return list.filter((c) => (seen.has(c.sourceUrl) ? false : (seen.add(c.sourceUrl), true)));
}

/** File name for an imported photo: the same source always gets the same name. */
export async function storageName(sourceUrl: string): Promise<string> {
  const { createHash } = await import('node:crypto');
  return createHash('sha1').update(sourceUrl).digest('hex').slice(0, 16);
}

/** What the app stores per photo (place_photos row / src/data/places_photos.json). */
export type StoredPhoto = {
  url: string;
  thumbUrl: string;
  width: number;
  height: number;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
  source: Source;
};
