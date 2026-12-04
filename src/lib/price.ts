/**
 * Optional approximate Lebanese pound amount next to USD prices.
 * The rate comes from app_settings.usd_lbp_rate (admins update it); this is the fallback.
 */
export const DEFAULT_USD_LBP_RATE = 89_500;

/** 80 → "7,160,000": rounded to the nearest 10,000 LBP, since the rate is approximate anyway. */
export function approxLbp(usd: number, rate: number): string {
  const lbp = Math.round((usd * rate) / 10_000) * 10_000;
  return lbp.toLocaleString('en-US');
}

/** Set by the app store from the user's setting; read by formatPrice. */
export const priceDisplay: { lbpRate: number | null } = { lbpRate: null };
