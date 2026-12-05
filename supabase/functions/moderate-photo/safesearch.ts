// Decision rules for Google Cloud Vision SafeSearch (PLAN.md Section 9 "Content moderation").
// Kept apart from index.ts so the rules can be tested without Deno.

export const VISION_URL = 'https://vision.googleapis.com/v1/images:annotate';

export type Likelihood = 'UNKNOWN' | 'VERY_UNLIKELY' | 'UNLIKELY' | 'POSSIBLE' | 'LIKELY' | 'VERY_LIKELY';
export type SafeSearch = Partial<Record<'adult' | 'violence' | 'racy' | 'medical' | 'spoof', Likelihood>>;

const RANK: Record<Likelihood, number> = { UNKNOWN: 0, VERY_UNLIKELY: 1, UNLIKELY: 2, POSSIBLE: 3, LIKELY: 4, VERY_LIKELY: 5 };

/**
 * Flag nudity and violence: adult or violence LIKELY or more; racy only VERY_LIKELY
 * (wedding, beach and fashion shoots are often "racy: likely" without being a problem).
 */
export function verdict(s: SafeSearch | null | undefined): { flagged: boolean; labels: SafeSearch } {
  const labels: SafeSearch = { adult: s?.adult ?? 'UNKNOWN', violence: s?.violence ?? 'UNKNOWN', racy: s?.racy ?? 'UNKNOWN' };
  const at = (k: keyof SafeSearch) => RANK[(s?.[k] ?? 'UNKNOWN') as Likelihood] ?? 0;
  const flagged = at('adult') >= RANK.LIKELY || at('violence') >= RANK.LIKELY || at('racy') >= RANK.VERY_LIKELY;
  return { flagged, labels };
}

export const annotateBody = (base64: string) => ({
  requests: [{ image: { content: base64 }, features: [{ type: 'SAFE_SEARCH_DETECTION' }] }],
});

/** The SafeSearch part of Vision's answer, or an error message. */
export function parseAnnotate(json: unknown): { safe: SafeSearch } | { error: string } {
  const r = (json as { responses?: { safeSearchAnnotation?: SafeSearch; error?: { message?: string } }[] })?.responses?.[0];
  if (!r) return { error: 'empty answer' };
  if (r.error) return { error: r.error.message ?? 'vision error' };
  if (!r.safeSearchAnnotation) return { error: 'no safeSearchAnnotation' };
  return { safe: r.safeSearchAnnotation };
}

/** Only photos in our own storage are checked (the function is called with a URL from the database). */
export const isOurStorage = (url: string, projectUrl: string) => !!projectUrl && url.startsWith(`${projectUrl.replace(/\/$/, '')}/storage/v1/object/public/`);
