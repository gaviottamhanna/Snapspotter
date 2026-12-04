/**
 * Photo sources for the place photo importer: Wikimedia Commons, Pexels and (optional)
 * Unsplash. Only licences that allow reuse in an app are accepted; each candidate keeps
 * its author, licence and source page for the credit line.
 */
export type Candidate = {
  source: 'Wikimedia Commons' | 'Pexels' | 'Unsplash';
  downloadUrl: string;
  sourceUrl: string;
  author: string;
  license: string;
  width: number;
  height: number;
  /** Unsplash asks apps to call this when a photo is downloaded. */
  trackUrl?: string;
};

const UA = 'SnapSpotterPhotoImport/1.0 (+https://snapspotter.app)';
const MIN_WIDTH = 1200;

/**
 * Commons "LicenseShortName" → the label we show, or null when it does not allow reuse.
 * Accepted: CC0, public domain, CC BY and CC BY-SA (any version). Not NC / ND / unknown.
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

type CommonsPage = {
  title: string;
  imageinfo?: {
    url: string;
    thumburl?: string;
    descriptionurl: string;
    width: number;
    height: number;
    mime: string;
    extmetadata?: Record<string, { value: string }>;
  }[];
};

/** Turn a Commons API answer into candidates, dropping unusable licences and small files. */
export function commonsCandidates(pages: CommonsPage[]): Candidate[] {
  const out: Candidate[] = [];
  for (const p of pages) {
    const ii = p.imageinfo?.[0];
    if (!ii || !/^image\/(jpeg|png)$/.test(ii.mime) || ii.width < MIN_WIDTH) continue;
    const meta = ii.extmetadata ?? {};
    const license = normalizeLicense(meta.LicenseShortName?.value);
    if (!license) continue;
    // Some files are marked as needing no attribution, but we credit them anyway.
    const author = stripHtml(meta.Artist?.value) || stripHtml(meta.Credit?.value) || 'Unknown author';
    out.push({
      source: 'Wikimedia Commons',
      downloadUrl: ii.thumburl ?? ii.url,
      sourceUrl: ii.descriptionurl,
      author,
      license,
      width: ii.width,
      height: ii.height,
    });
  }
  return out;
}

async function getJson(url: string, headers: Record<string, string> = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${new URL(url).host}`);
  return res.json();
}

export async function searchCommons(term: string, limit = 12): Promise<Candidate[]> {
  const q = new URLSearchParams({
    action: 'query',
    format: 'json',
    generator: 'search',
    gsrsearch: `${term} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1600',
    iiextmetadatafilter: 'LicenseShortName|Artist|Credit',
    origin: '*',
  });
  const json = await getJson(`https://commons.wikimedia.org/w/api.php?${q}`);
  return commonsCandidates(Object.values(json.query?.pages ?? {}) as CommonsPage[]);
}

export async function searchPexels(term: string, key: string, limit = 10): Promise<Candidate[]> {
  const q = new URLSearchParams({ query: term, per_page: String(limit), orientation: 'landscape' });
  const json = await getJson(`https://api.pexels.com/v1/search?${q}`, { Authorization: key });
  return (json.photos ?? [])
    .filter((p: { width: number }) => p.width >= MIN_WIDTH)
    .map((p: { src: { large2x: string; original: string }; url: string; photographer: string; width: number; height: number }) => ({
      source: 'Pexels' as const,
      downloadUrl: p.src.large2x ?? p.src.original,
      sourceUrl: p.url,
      author: p.photographer,
      license: 'Pexels License',
      width: p.width,
      height: p.height,
    }));
}

export async function searchUnsplash(term: string, key: string, limit = 10): Promise<Candidate[]> {
  const q = new URLSearchParams({ query: term, per_page: String(limit), orientation: 'landscape' });
  const json = await getJson(`https://api.unsplash.com/search/photos?${q}`, { Authorization: `Client-ID ${key}` });
  return (json.results ?? []).map(
    (p: { urls: { raw: string }; links: { html: string; download_location: string }; user: { name: string }; width: number; height: number }) => ({
      source: 'Unsplash' as const,
      downloadUrl: `${p.urls.raw}&w=1600&fm=jpg&q=85`,
      sourceUrl: `${p.links.html}?utm_source=snapspotter&utm_medium=referral`,
      author: p.user.name,
      license: 'Unsplash License',
      width: p.width,
      height: p.height,
      trackUrl: p.links.download_location,
    }),
  );
}

/** Keep the first copy of each source page, in the order the sources were searched. */
export function dedupe(list: Candidate[], already: Set<string>): Candidate[] {
  const seen = new Set(already);
  return list.filter((c) => (seen.has(c.sourceUrl) ? false : (seen.add(c.sourceUrl), true)));
}

/** File name for an imported photo: stable for the same source, so re-runs overwrite it. */
export async function storageName(sourceUrl: string): Promise<string> {
  const { createHash } = await import('node:crypto');
  return createHash('sha1').update(sourceUrl).digest('hex').slice(0, 16);
}

export { UA };
