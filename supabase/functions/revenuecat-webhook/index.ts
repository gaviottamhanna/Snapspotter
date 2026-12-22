// RevenueCat → Supabase. Keeps public.subscriptions in step with the App Store / Google Play.
// Subscription product ids name the plan level (snapspotter_<kind>_starter|plus|premium);
// one-time products: snapspotter_<kind>_sell_unlock_once ($10) and snapspotter_listing_post_once ($5).
//
// Deploy:  supabase functions deploy revenuecat-webhook --no-verify-jwt
// Secrets: supabase secrets set REVENUECAT_WEBHOOK_AUTH=<long random string>
// RevenueCat → Project → Integrations → Webhooks:
//   URL: https://<project>.supabase.co/functions/v1/revenuecat-webhook
//   Authorization header: Bearer <the same long random string>
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const secret = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';

type RcEvent = {
  id?: string;
  transaction_id?: string;
  type: string;
  app_user_id: string;
  original_app_user_id?: string;
  product_id?: string;
  new_product_id?: string;
  entitlement_ids?: string[] | null;
  period_type?: 'TRIAL' | 'INTRO' | 'NORMAL' | 'PROMOTIONAL' | 'PREPAID';
  expiration_at_ms?: number | null;
  store?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Which page a product or entitlement belongs to. */
function kindOf(e: RcEvent): 'photographer' | 'studio' | 'agency' | null {
  const names = [...(e.entitlement_ids ?? []), e.new_product_id ?? '', e.product_id ?? ''].join(' ').toLowerCase();
  if (names.includes('studio')) return 'studio';
  // Owner (22 Dec 2026): agencies have their own plans; film makers' plans are for their photographer page.
  if (names.includes('agency')) return 'agency';
  if (names.includes('photographer') || names.includes('filmmaker')) return 'photographer';
  return null;
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || !timingSafeEqual(auth, `Bearer ${secret}`)) return new Response('unauthorized', { status: 401 });

  const body = (await req.json().catch(() => null)) as { event?: RcEvent } | null;
  const e = body?.event;
  if (!e) return new Response('bad request', { status: 400 });

  const uid = [e.app_user_id, e.original_app_user_id].find((x) => x && UUID.test(x));

  // One-time products: the $10 selling unlock and the $5 listing credit.
  if (e.type === 'NON_RENEWING_PURCHASE') {
    const product = e.product_id ?? '';
    const eventId = e.transaction_id ?? e.id;
    if (!uid || !eventId || !/sell_unlock|listing/.test(product)) return Response.json({ result: 'ignored' });
    const { data, error } = await db.rpc('apply_store_purchase', { p_uid: uid, p_event: eventId, p_product: product });
    if (error) return new Response(error.message, { status: 500 });
    return Response.json({ result: data });
  }

  // The $10 unlock and the $5 listing are never plans, even if one was set up as a store subscription
  // by mistake: don't let them switch a plan on.
  if (/sell_unlock|listing/.test(`${e.product_id ?? ''} ${e.new_product_id ?? ''}`)) return Response.json({ result: 'ignored' });

  // Owner (13 Dec 2026): the influencer blue tick, $10 a month (product snapspotter_creator_tick).
  if (/creator/i.test([...(e.entitlement_ids ?? []), e.new_product_id ?? '', e.product_id ?? ''].join(' '))) {
    if (!uid) return Response.json({ result: 'ignored' });
    const { data, error } = await db.rpc('apply_creator_tick', {
      p_uid: uid,
      p_type: e.type,
      p_expires_at: e.expiration_at_ms ? new Date(e.expiration_at_ms).toISOString() : null,
    });
    if (error) return new Response(error.message, { status: 500 });
    return Response.json({ result: data });
  }

  const kind = kindOf(e);
  // Anonymous RevenueCat ids, TEST events and unknown products: acknowledge so RevenueCat stops retrying.
  if (!uid || !kind) return Response.json({ result: 'ignored' });

  const { data, error } = await db.rpc('apply_store_event', {
    p_uid: uid,
    p_kind: kind,
    p_type: e.type,
    p_period_type: e.period_type ?? null,
    p_expires_at: e.expiration_at_ms ? new Date(e.expiration_at_ms).toISOString() : null,
    p_store: e.store ?? null,
    p_product: e.new_product_id ?? e.product_id ?? null,
  });
  // A 500 makes RevenueCat retry later.
  if (error) return new Response(error.message, { status: 500 });
  return Response.json({ result: data });
});
