/**
 * "Please update the app": the minimum app version is stored in the database
 * (app_settings.min_version = {"ios": "1.0.0", "android": "1.0.0"}). Phones with an older
 * version see a full-screen message with a button to the store. Raise it only when old versions
 * really can't work any more (for example after a database change they don't understand).
 */

/** Compares "1.2.10" with "1.3": -1 if a is older, 0 if equal, 1 if newer. Missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

/** True when the installed version is older than the minimum. Unknown versions never block. */
export function mustUpdate(installed: string | null | undefined, minimum: string | null | undefined): boolean {
  if (!installed || !minimum) return false;
  return compareVersions(installed, minimum) < 0;
}

export type UpdateRule = { min: string | null; storeUrl: string | null };

/** Reads the rule for one platform from the app_settings values. */
export function updateRule(platform: string, minVersion: unknown, storeUrls: unknown): UpdateRule {
  const pick = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>)[platform] : undefined);
  const min = pick(minVersion);
  const url = pick(storeUrls);
  return { min: typeof min === 'string' && min.trim() ? min.trim() : null, storeUrl: typeof url === 'string' && url.trim() ? url.trim() : null };
}
