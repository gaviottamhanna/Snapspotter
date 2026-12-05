/**
 * In-app subscriptions through RevenueCat (Apple App Store and Google Play).
 *
 * Lebanese users pay with any card on their Apple ID / Google Play account,
 * including a Whish Money Visa card, so the app needs no Whish integration.
 *
 * TODO(payments): a "Pay by Whish" web checkout could be added later for people
 * without a store card, but only outside the app (e.g. on the website). Linking to
 * an external checkout from inside the app breaks App Store and Google Play rules
 * for digital subscriptions, so do not add one here.
 */
import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { config } from './config';
import type { ProKind } from './remote';

/** Store product ids (create them in App Store Connect and Google Play Console). */
export const PRODUCTS: Record<ProKind, string> = {
  photographer: 'snapspotter_photographer_monthly', // $15/month, 2-month free trial (introductory offer)
  studio: 'snapspotter_studio_monthly', // $25/month, 2-month free trial
};
/** RevenueCat entitlements, each attached to one product above. */
export const ENTITLEMENTS: Record<ProKind, string> = { photographer: 'photographer_pro', studio: 'studio_pro' };

// Public SDK keys from RevenueCat → Project → API keys (safe in the app).
// Subscriptions stay off until SUBSCRIPTIONS_ENABLED=true (store products and payouts set up).
const apiKey = config.subscriptionsEnabled
  ? Platform.select({ ios: config.revenuecatIosKey, android: config.revenuecatAndroidKey })
  : undefined;

export const purchasesEnabled = !!apiKey;

export type ProEntitlement = { active: boolean; trial: boolean; billingIssue: boolean; willRenew: boolean; expiresAt?: number };
export type Entitlements = Record<ProKind, ProEntitlement>;

let configured = false;

/** Call once the user is known: purchases belong to the Supabase user id (the webhook relies on it). */
export async function initPurchases(uid: string | null) {
  if (!apiKey) return;
  if (!configured) {
    if (__DEV__) void Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey, appUserID: uid ?? undefined });
    configured = true;
    return;
  }
  if (uid) await Purchases.logIn(uid);
  else if (!(await Purchases.isAnonymous())) await Purchases.logOut();
}

export function entitlementsFrom(info: CustomerInfo): Entitlements {
  const one = (kind: ProKind): ProEntitlement => {
    const e = info.entitlements.all[ENTITLEMENTS[kind]];
    return {
      active: !!e?.isActive,
      trial: e?.periodType === 'TRIAL',
      billingIssue: !!e?.billingIssueDetectedAt,
      willRenew: !!e?.willRenew,
      expiresAt: e?.expirationDateMillis ?? undefined,
    };
  };
  return { photographer: one('photographer'), studio: one('studio') };
}

export function onEntitlements(fn: (e: Entitlements) => void): () => void {
  if (!apiKey || !configured) return () => {};
  const listener = (info: CustomerInfo) => fn(entitlementsFrom(info));
  Purchases.addCustomerInfoUpdateListener(listener);
  return () => {
    Purchases.removeCustomerInfoUpdateListener(listener);
  };
}

export async function currentEntitlements(): Promise<Entitlements | null> {
  if (!apiKey || !configured) return null;
  return entitlementsFrom(await Purchases.getCustomerInfo());
}

/** The monthly package for each kind of page, from the current RevenueCat offering. */
export async function getPackages(): Promise<Partial<Record<ProKind, PurchasesPackage>>> {
  if (!apiKey || !configured) return {};
  const offerings = await Purchases.getOfferings();
  const all = Object.values(offerings.all).flatMap((o) => o.availablePackages);
  const find = (kind: ProKind) => all.find((p) => p.product.identifier.startsWith(PRODUCTS[kind]));
  return { photographer: find('photographer'), studio: find('studio') };
}

export type BuyResult = { ok: true; entitlements: Entitlements } | { ok: false; cancelled: boolean; error?: string };

export async function buy(pkg: PurchasesPackage): Promise<BuyResult> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return { ok: true, entitlements: entitlementsFrom(customerInfo) };
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean; message?: string };
    const cancelled = !!err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
    return { ok: false, cancelled, error: cancelled ? undefined : err.message };
  }
}

export async function restore(): Promise<Entitlements | null> {
  if (!apiKey || !configured) return null;
  return entitlementsFrom(await Purchases.restorePurchases());
}

/** Opens the store's own subscription settings (to cancel or change the card). */
export async function manageSubscriptions() {
  if (apiKey && configured) await Purchases.showManageSubscriptions();
}
