/** Pure helpers for agency packages (no app imports, so tests can load them). */
export type AgencyPackage = { name: string; priceUsd: number | null; period: 'month' | 'once'; includes: string };

/** Reads the packages column defensively (it is JSON). */
export function toPackages(v: unknown): AgencyPackage[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((p) => {
    if (!p || typeof p !== 'object') return [];
    const o = p as Record<string, unknown>;
    const name = typeof o.name === 'string' ? o.name : '';
    if (!name) return [];
    const price = typeof o.price_usd === 'number' ? o.price_usd : null;
    return [{ name, priceUsd: price, period: o.period === 'month' ? 'month' : 'once', includes: typeof o.includes === 'string' ? o.includes : '' }];
  });
}

/** Lowest package price, for the list card ("From $300"). */
export function startingPrice(a: { packages: AgencyPackage[] }): number | null {
  const prices = a.packages.map((p) => p.priceUsd).filter((x): x is number => x != null);
  return prices.length ? Math.min(...prices) : null;
}

