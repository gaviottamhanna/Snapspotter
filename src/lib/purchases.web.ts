/** The web preview has no in-app purchases; the subscription screen falls back to the demo flow. */
import type { ProKind } from './remote';

export const PRODUCTS: Record<ProKind, string> = { photographer: 'snapspotter_photographer_monthly', studio: 'snapspotter_studio_monthly' };
export const ENTITLEMENTS: Record<ProKind, string> = { photographer: 'photographer_pro', studio: 'studio_pro' };
export const purchasesEnabled = false;
export type ProEntitlement = { active: boolean; trial: boolean; billingIssue: boolean; willRenew: boolean; expiresAt?: number };
export type Entitlements = Record<ProKind, ProEntitlement>;
type Pkg = { product: { priceString: string; identifier: string; introPrice: null } };
export type BuyResult = { ok: true; entitlements: Entitlements } | { ok: false; cancelled: boolean; error?: string };

export async function initPurchases(_uid: string | null) {}
export function onEntitlements(_fn: (e: Entitlements) => void): () => void {
  return () => {};
}
export async function currentEntitlements(): Promise<Entitlements | null> {
  return null;
}
export async function getPackages(): Promise<Partial<Record<ProKind, Pkg>>> {
  return {};
}
export async function buy(_pkg: Pkg): Promise<BuyResult> {
  return { ok: false, cancelled: false, error: 'Purchases are not available on the web.' };
}
export async function restore(): Promise<Entitlements | null> {
  return null;
}
export async function manageSubscriptions() {}
