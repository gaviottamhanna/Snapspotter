# Owner's business rules (sent 9 Dec 2026, word for word)

The owner pasted this document in the chat after asking to set up subscriptions. It is kept here
exactly as sent. It is the owner's requirement; the code in it is an example, not the app's code.

```ts
/**
 * Photography App — Business Logic
 * ---------------------------------
 * Rules:
 *  1. First 2 months: the app is FREE for everyone.
 *     BUT selling photos is NOT free during those 2 months → $10 fee to unlock selling.
 *  2. After the 2 months: photographers / studios must pick a subscription plan.
 *     Any active plan unlocks selling photos at no extra cost.
 *  3. Photographer plans:  $15 → 15 pics | $25 → 30 pics + 3 reels | $40 → 50 pics + 10 reels + TOP of search
 *  4. Studio plans:        $25 → 15 pics + 1 reel | $35 → 25 pics + 5 reels | $50 → 60 pics + 15 reels
 *  5. Posting a house or a boat: $5 per post.
 *  6. Visitors: submit "Hidden Gems" (photo + details). When approved they earn points.
 *     Points → discount code on a photo session or studio booking.
 *
 * Assumptions (change in CONFIG if needed):
 *  - Subscriptions are monthly; quotas reset each billing month.
 *  - Posting during the free 2 months has no quota.
 *  - Points values and discount tiers are placeholders.
 */

// ============================ CONFIG ============================

export const CONFIG = {
  FREE_TRIAL_MONTHS: 2,
  SELLING_FEE_DURING_TRIAL: 10, // USD
  PROPERTY_LISTING_FEE: 5, // USD per house/boat post
  PLAN_DURATION_DAYS: 30,
  GEM_APPROVED_POINTS: 50, // points a visitor earns per approved hidden gem
  // Redeem points for a discount (points needed → % off)
  DISCOUNT_TIERS: [
    { points: 100, percentOff: 10 },
    { points: 250, percentOff: 25 },
    { points: 500, percentOff: 50 },
  ],
};

// ============================ TYPES ============================

export type Role = "visitor" | "photographer" | "studio" | "property_owner";
export type MediaType = "picture" | "reel";
export type PropertyType = "house" | "boat";

export interface Plan {
  id: string;
  role: "photographer" | "studio";
  priceUSD: number;
  maxPictures: number;
  maxReels: number;
  topOfSearch: boolean;
}

export interface User {
  id: string;
  name: string;
  role: Role;
  joinedAt: Date;
  // subscription
  planId?: string;
  planStartedAt?: Date;
  planExpiresAt?: Date;
  trialSellingUnlocked: boolean; // paid the $10 during the free 2 months
  // usage in the current billing period
  picturesUsed: number;
  reelsUsed: number;
  // rewards
  points: number;
}

export interface Payment {
  userId: string;
  amountUSD: number;
  reason: string;
  date: Date;
}

export interface PropertyListing {
  id: string;
  ownerId: string;
  type: PropertyType;
  title: string;
  description: string;
  createdAt: Date;
}

export interface HiddenGem {
  id: string;
  visitorId: string;
  title: string;
  location: string;
  description: string;
  photoUrl: string;
  status: "pending" | "approved" | "rejected";
  createdAt: Date;
}

export interface DiscountCode {
  code: string;
  userId: string;
  percentOff: number;
  appliesTo: "photo_session" | "studio_booking";
  used: boolean;
}

// ============================ PLANS ============================

export const PLANS: Plan[] = [
  // Photographers
  { id: "photo_basic",   role: "photographer", priceUSD: 15, maxPictures: 15, maxReels: 0,  topOfSearch: false },
  { id: "photo_plus",    role: "photographer", priceUSD: 25, maxPictures: 30, maxReels: 3,  topOfSearch: false },
  { id: "photo_premium", role: "photographer", priceUSD: 40, maxPictures: 50, maxReels: 10, topOfSearch: true  },
  // Studios
  { id: "studio_basic",   role: "studio", priceUSD: 25, maxPictures: 15, maxReels: 1,  topOfSearch: false },
  { id: "studio_plus",    role: "studio", priceUSD: 35, maxPictures: 25, maxReels: 5,  topOfSearch: false },
  { id: "studio_premium", role: "studio", priceUSD: 50, maxPictures: 60, maxReels: 15, topOfSearch: false },
];

export const getPlan = (id?: string) => PLANS.find((p) => p.id === id);

// ============================ STORAGE (in-memory, swap for a DB) ============================

export const db = {
  users: new Map<string, User>(),
  payments: [] as Payment[],
  listings: [] as PropertyListing[],
  gems: [] as HiddenGem[],
  discountCodes: [] as DiscountCode[],
};

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`;

function charge(userId: string, amountUSD: number, reason: string, now = new Date()): Payment {
  // Plug your real payment gateway here (Stripe, Whish, OMT, ...)
  const payment = { userId, amountUSD, reason, date: now };
  db.payments.push(payment);
  return payment;
}

function getUser(userId: string): User {
  const u = db.users.get(userId);
  if (!u) throw new Error("User not found");
  return u;
}

// ============================ USERS ============================

export function registerUser(name: string, role: Role, now = new Date()): User {
  const user: User = {
    id: uid("usr"),
    name,
    role,
    joinedAt: now,
    trialSellingUnlocked: false,
    picturesUsed: 0,
    reelsUsed: 0,
    points: 0,
  };
  db.users.set(user.id, user);
  return user;
}

// ============================ FREE TRIAL (first 2 months) ============================

export function isInFreeTrial(user: User, now = new Date()): boolean {
  const end = new Date(user.joinedAt);
  end.setMonth(end.getMonth() + CONFIG.FREE_TRIAL_MONTHS);
  return now < end;
}

/** During the free 2 months, selling costs $10 to unlock. */
export function payTrialSellingFee(userId: string, now = new Date()): Payment {
  const user = getUser(userId);
  if (user.role !== "photographer" && user.role !== "studio")
    throw new Error("Only photographers and studios can sell photos");
  if (!isInFreeTrial(user, now))
    throw new Error("Free period is over — subscribe to a plan to sell");
  if (user.trialSellingUnlocked) throw new Error("Selling already unlocked");
  const p = charge(user.id, CONFIG.SELLING_FEE_DURING_TRIAL, "Unlock selling (free period)", now);
  user.trialSellingUnlocked = true;
  return p;
}

// ============================ SUBSCRIPTIONS ============================

export function hasActivePlan(user: User, now = new Date()): boolean {
  return !!user.planId && !!user.planExpiresAt && now < user.planExpiresAt;
}

export function subscribe(userId: string, planId: string, now = new Date()): Payment {
  const user = getUser(userId);
  const plan = getPlan(planId);
  if (!plan) throw new Error("Plan not found");
  if (plan.role !== user.role) throw new Error(`This plan is for ${plan.role}s only`);

  const p = charge(user.id, plan.priceUSD, `Subscription: ${plan.id}`, now);
  const expires = new Date(now);
  expires.setDate(expires.getDate() + CONFIG.PLAN_DURATION_DAYS);

  user.planId = plan.id;
  user.planStartedAt = now;
  user.planExpiresAt = expires;
  user.picturesUsed = 0; // new billing period → reset quota
  user.reelsUsed = 0;
  return p;
}

// ============================ PERMISSIONS ============================

/** Can this photographer/studio sell photos right now? */
export function canSellPhotos(user: User, now = new Date()): boolean {
  if (user.role !== "photographer" && user.role !== "studio") return false;
  if (isInFreeTrial(user, now)) return user.trialSellingUnlocked; // needs the $10
  return hasActivePlan(user, now); // after trial: any plan = selling included
}

/** Can this user post a picture / reel right now? */
export function canPost(user: User, type: MediaType, now = new Date()): { ok: boolean; reason?: string } {
  if (user.role !== "photographer" && user.role !== "studio")
    return { ok: false, reason: "Only photographers and studios post portfolio media" };

  if (isInFreeTrial(user, now)) return { ok: true }; // free 2 months

  if (!hasActivePlan(user, now)) return { ok: false, reason: "Subscribe to a plan to keep posting" };

  const plan = getPlan(user.planId)!;
  if (type === "picture" && user.picturesUsed >= plan.maxPictures)
    return { ok: false, reason: `Picture limit reached (${plan.maxPictures}). Upgrade your plan.` };
  if (type === "reel" && user.reelsUsed >= plan.maxReels)
    return { ok: false, reason: plan.maxReels === 0 ? "Your plan has no reels. Upgrade to post reels." : `Reel limit reached (${plan.maxReels}). Upgrade your plan.` };

  return { ok: true };
}

export function postMedia(userId: string, type: MediaType, now = new Date()): void {
  const user = getUser(userId);
  const check = canPost(user, type, now);
  if (!check.ok) throw new Error(check.reason);
  if (type === "picture") user.picturesUsed++;
  else user.reelsUsed++;
}

// ============================ SEARCH ============================

/** Photographers on the $40 plan always show first. */
export function searchPhotographers(query: string, now = new Date()): User[] {
  const q = query.trim().toLowerCase();
  const results = [...db.users.values()].filter(
    (u) => u.role === "photographer" && u.name.toLowerCase().includes(q),
  );
  const isTop = (u: User) => hasActivePlan(u, now) && !!getPlan(u.planId)?.topOfSearch;
  return results.sort((a, b) => Number(isTop(b)) - Number(isTop(a)));
}

// ============================ HOUSES & BOATS ($5 per post) ============================

export function postProperty(
  ownerId: string,
  type: PropertyType,
  title: string,
  description: string,
  now = new Date(),
): PropertyListing {
  const owner = getUser(ownerId);
  charge(owner.id, CONFIG.PROPERTY_LISTING_FEE, `Post ${type}: ${title}`, now);
  const listing: PropertyListing = { id: uid("lst"), ownerId, type, title, description, createdAt: now };
  db.listings.push(listing);
  return listing;
}

// ============================ HIDDEN GEMS & POINTS (visitors) ============================

export function submitHiddenGem(
  visitorId: string,
  data: { title: string; location: string; description: string; photoUrl: string },
  now = new Date(),
): HiddenGem {
  const visitor = getUser(visitorId);
  if (visitor.role !== "visitor") throw new Error("Hidden gems are submitted by visitors");
  if (!data.title || !data.location || !data.description || !data.photoUrl)
    throw new Error("Photo, title, location and description are required");
  const gem: HiddenGem = { id: uid("gem"), visitorId, ...data, status: "pending", createdAt: now };
  db.gems.push(gem);
  return gem;
}

/** Admin reviews the gem. Approved → visitor earns points. */
export function reviewHiddenGem(gemId: string, approve: boolean): HiddenGem {
  const gem = db.gems.find((g) => g.id === gemId);
  if (!gem) throw new Error("Gem not found");
  if (gem.status !== "pending") throw new Error("Gem already reviewed");
  gem.status = approve ? "approved" : "rejected";
  if (approve) getUser(gem.visitorId).points += CONFIG.GEM_APPROVED_POINTS;
  return gem;
}

/** Turn points into a discount code for a photo session or studio booking. */
export function redeemPoints(
  userId: string,
  pointsToSpend: number,
  appliesTo: DiscountCode["appliesTo"],
): DiscountCode {
  const user = getUser(userId);
  const tier = CONFIG.DISCOUNT_TIERS.find((t) => t.points === pointsToSpend);
  if (!tier) throw new Error(`Choose one of: ${CONFIG.DISCOUNT_TIERS.map((t) => t.points).join(", ")} points`);
  if (user.points < tier.points) throw new Error(`Not enough points (you have ${user.points})`);

  user.points -= tier.points;
  const code: DiscountCode = {
    code: `GEM-${tier.percentOff}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    userId,
    percentOff: tier.percentOff,
    appliesTo,
    used: false,
  };
  db.discountCodes.push(code);
  return code;
}

/** Apply a discount code when booking. Returns the final price. */
export function applyDiscount(code: string, bookingType: DiscountCode["appliesTo"], priceUSD: number): number {
  const dc = db.discountCodes.find((d) => d.code === code);
  if (!dc) throw new Error("Invalid code");
  if (dc.used) throw new Error("Code already used");
  if (dc.appliesTo !== bookingType) throw new Error(`This code is only for ${dc.appliesTo.replace("_", " ")}`);
  dc.used = true;
  return +(priceUSD * (1 - dc.percentOff / 100)).toFixed(2);
}

// ============================ DEMO ============================

if (require.main === module) {
  const joined = new Date("2026-01-01");
  const inTrial = new Date("2026-02-01");
  const afterTrial = new Date("2026-03-15");

  const rami = registerUser("Rami Photography", "photographer", joined);
  const lea = registerUser("Lea Shots", "photographer", joined);
  const studio = registerUser("Beirut Studio", "studio", joined);
  const visitor = registerUser("Maya", "visitor", joined);
  const owner = registerUser("Karim", "property_owner", joined);

  console.log("— Free 2 months —");
  console.log("Rami can post?", canPost(rami, "picture", inTrial).ok);
  console.log("Rami can sell (before $10)?", canSellPhotos(rami, inTrial));
  payTrialSellingFee(rami.id, inTrial);
  console.log("Rami can sell (after $10)?", canSellPhotos(rami, inTrial));

  console.log("\n— After 2 months —");
  console.log("Rami can sell without plan?", canSellPhotos(rami, afterTrial));
  subscribe(rami.id, "photo_basic", afterTrial);
  subscribe(lea.id, "photo_premium", afterTrial);
  subscribe(studio.id, "studio_plus", afterTrial);
  console.log("Rami can sell with plan?", canSellPhotos(rami, afterTrial));
  console.log("Rami ($15) can post a reel?", canPost(rami, "reel", afterTrial));
  console.log("Search results (premium first):", searchPhotographers("", afterTrial).map((u) => u.name));

  console.log("\n— House / boat —");
  postProperty(owner.id, "boat", "Jounieh yacht", "12m, 8 people", afterTrial);
  console.log("Listings:", db.listings.length);

  console.log("\n— Hidden gems —");
  for (let i = 0; i < 2; i++) {
    const g = submitHiddenGem(visitor.id, {
      title: `Secret spot ${i + 1}`,
      location: "Batroun",
      description: "Quiet beach behind the old port",
      photoUrl: "https://example.com/gem.jpg",
    });
    reviewHiddenGem(g.id, true);
  }
  console.log("Maya points:", visitor.points);
  const code = redeemPoints(visitor.id, 100, "photo_session");
  console.log("Discount code:", code.code, `(${code.percentOff}% off)`);
  console.log("$80 session after discount:", applyDiscount(code.code, "photo_session", 80));

  console.log("\nTotal revenue: $" + db.payments.reduce((s, p) => s + p.amountUSD, 0));
}
```
