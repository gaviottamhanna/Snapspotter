/** The web preview has no in-app purchases; the subscription screen falls back to the demo flow. */
import type { ProKind } from './remote';

export const ENTITLEMENTS: Record<ProKind, string> = { photographer: 'photographer_pro', studio: 'studio_pro' };
export const purchasesEnabled = false;
export type ProEntitlement = { active: boolean; trial: boolean; billingIssue: boolean; willRenew: boolean; expiresAt?: number };
export type Entitlements = Record<ProKind, ProEntitlement>;
export type Offer = { productId: string; priceString: string };
export type BuyResult = { ok: true; entitlements: Entitlements } | { ok: false; cancelled: boolean; error?: string };

export async function initPurchases(_uid: string | null) {}
export function onEntitlements(_fn: (e: Entitlements) => void): () => void {
  return () => {};
}
export async function currentEntitlements(): Promise<Entitlements | null> {
  return null;
}
export async function getOffers(_ids: string[]): Promise<Record<string, Offer>> {
  return {};
}
export async function buy(_offer: Offer): Promise<BuyResult> {
  return { ok: false, cancelled: false, error: undefined };
}
export async function restore(): Promise<Entitlements | null> {
  return null;
}
export async function manageSubscriptions() {}
