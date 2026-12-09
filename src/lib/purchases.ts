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
import Purchases, { LOG_LEVEL, PRODUCT_CATEGORY, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage, type PurchasesStoreProduct } from 'react-native-purchases';
import { config } from './config';
import type { ProKind } from './remote';

/**
 * Store product ids: src/lib/plans.ts (productId). Monthly subscriptions per plan level, e.g.
 * snapspotter_photographer_plus, plus one-time products for the $10 selling unlock and the
 * $5 listing post. The free months are given by the server, so the products have no store trial.
 */
/** RevenueCat entitlements: every plan level of a kind is attached to that kind's entitlement. */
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

/** Something to buy in the store, with the store's own price text (in the buyer's currency). */
export type Offer = { productId: string; priceString: string; pkg?: PurchasesPackage; product?: PurchasesStoreProduct };

/** Google names subscriptions "<product>:<base plan>"; compare the product part. */
const baseId = (id: string) => id.split(':')[0];

/** Offers for these product ids: subscriptions from the RevenueCat offerings, one-time products from the store. */
export async function getOffers(ids: string[]): Promise<Record<string, Offer>> {
  if (!apiKey || !configured) return {};
  const out: Record<string, Offer> = {};
  const offerings = await Purchases.getOfferings();
  for (const pkg of Object.values(offerings.all).flatMap((o) => o.availablePackages)) {
    const id = baseId(pkg.product.identifier);
    if (ids.includes(id) && !out[id]) out[id] = { productId: id, priceString: pkg.product.priceString, pkg };
  }
  const missing = ids.filter((id) => !out[id]);
  if (missing.length) {
    for (const product of await Purchases.getProducts(missing, PRODUCT_CATEGORY.NON_SUBSCRIPTION)) {
      out[baseId(product.identifier)] = { productId: baseId(product.identifier), priceString: product.priceString, product };
    }
  }
  return out;
}

export type BuyResult = { ok: true; entitlements: Entitlements } | { ok: false; cancelled: boolean; error?: string };

export async function buy(offer: Offer): Promise<BuyResult> {
  try {
    const { customerInfo } = offer.pkg ? await Purchases.purchasePackage(offer.pkg) : await Purchases.purchaseStoreProduct(offer.product!);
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
