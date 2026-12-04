-- In-app subscriptions through RevenueCat (Apple App Store / Google Play).
-- RevenueCat calls supabase/functions/revenuecat-webhook, which calls apply_store_event.

alter table public.subscriptions
  add column if not exists product_id text,
  add column if not exists will_renew boolean not null default true,
  add column if not exists billing_issue_at timestamptz;

-- p_uid is the RevenueCat app user id, which the app sets to the Supabase user id.
create or replace function public.apply_store_event(
  p_uid uuid,
  p_kind public.page_kind,
  p_type text,
  p_period_type text,
  p_expires_at timestamptz,
  p_store text,
  p_product text
) returns text language plpgsql security definer set search_path = public as $$
declare
  pid text := (case p_kind when 'photographer' then 'ph-' else 'st-' end) || p_uid::text;
  s public.subscriptions;
begin
  if public.page_owner(p_kind::text, pid) is distinct from p_uid then
    return 'no page';  -- bought before creating the page; the app re-syncs when the page exists
  end if;
  insert into subscriptions (page_kind, page_id, owner_id) values (p_kind, pid, p_uid) on conflict do nothing;
  select * into s from subscriptions where page_kind = p_kind and page_id = pid for update;

  if p_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT') then
    if p_period_type = 'TRIAL' then
      -- One free trial per page: a second store trial does not restart the page's trial dates.
      update subscriptions set plan = 'trial', trial_used = true,
        trial_start = coalesce(trial_start, now()),
        trial_end = case when s.trial_used and s.trial_end is not null then s.trial_end else p_expires_at end,
        current_period_end = p_expires_at, billing_issue = false, billing_issue_at = null,
        will_renew = true, store = p_store, product_id = p_product, updated_at = now()
        where page_kind = p_kind and page_id = pid;
    else
      update subscriptions set plan = 'paid', current_period_end = p_expires_at, billing_issue = false,
        billing_issue_at = null, will_renew = true, store = p_store, product_id = p_product, updated_at = now()
        where page_kind = p_kind and page_id = pid;
    end if;
  elsif p_type = 'BILLING_ISSUE' then
    -- Renewal failed (often a prepaid card such as Whish with a low balance). The store's
    -- grace period keeps the plan active while it retries; the app shows a top-up banner.
    update subscriptions set billing_issue = true, billing_issue_at = now(), updated_at = now()
      where page_kind = p_kind and page_id = pid;
  elsif p_type = 'CANCELLATION' then
    update subscriptions set will_renew = false, updated_at = now() where page_kind = p_kind and page_id = pid;
  elsif p_type = 'EXPIRATION' then
    update subscriptions set billing_issue = false, billing_issue_at = null, current_period_end = p_expires_at,
      updated_at = now() where page_kind = p_kind and page_id = pid;
    perform public.enforce_basic(p_kind, pid);  -- keep 5 published photos, the rest go to draft
  else
    return 'ignored';
  end if;
  return 'ok';
end $$;

revoke execute on function public.apply_store_event(uuid, public.page_kind, text, text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.apply_store_event(uuid, public.page_kind, text, text, timestamptz, text, text) to service_role;
