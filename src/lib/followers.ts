/** Owner (30 Dec 2026): influencers' followers, shown short: 950, 12.5K, 1.2M. */
export function shortCount(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '0';
  const cut = (x: number) => (x >= 100 ? String(Math.floor(x)) : String(Math.floor(x * 10) / 10));
  if (n >= 1_000_000) return `${cut(n / 1_000_000)}M`;
  if (n >= 1_000) return `${cut(n / 1_000)}K`;
  return String(Math.floor(n));
}

/** What a person typed ("12,500", "12.5k", "1.2M") as a whole number, or null when it is not a number. */
export function parseCount(text: string): number | null {
  const m = /^\s*([\d.,]+)\s*([kKmM]?)\s*$/.exec(text);
  if (!m) return null;
  const unit = m[2].toLowerCase();
  const raw = unit ? m[1].replace(/,/g, '.') : m[1].replace(/[.,]/g, '');
  const n = Number(raw) * (unit === 'm' ? 1_000_000 : unit === 'k' ? 1_000 : 1);
  return Number.isFinite(n) && n >= 0 && n <= 2_000_000_000 ? Math.round(n) : null;
}

export const MIN_CREATOR_PHOTOS = 3;
export const MAX_CREATOR_PHOTOS = 10;
