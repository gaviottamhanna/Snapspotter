-- Owner's business rules, 9 Dec 2026 (docs/owner-business-rules-2026-12-09.md).
--  1. The first 2 months after joining are free for every photographer and studio page
--     (no button to press any more). Selling photos in those months costs a one-time $10.
--  2. After that a page picks a plan; any active plan includes selling.
--  3. Photographer plans: starter $15 → 15 photos | plus $25 → 30 photos + 3 reels |
--     premium $40 → 50 photos + 10 reels + top of search.
--  4. Studio plans: starter $25 → 15 photos + 1 reel | plus $35 → 25 photos + 5 reels |
--     premium $50 → 60 photos + 15 reels.
--  5. Posting a house / boat / any owner listing: $5 per post (a "listing credit").
-- Limits count what is on the page (published), not uploads per month.
-- Reels are links to Instagram / TikTok / YouTube (no video files are stored).
-- Payments come from the App Store / Google Play through RevenueCat (revenuecat-webhook);
-- until those accounts exist an admin switches plans on by hand (store = 'manual').

/* ---------------------------- plan level ---------------------------- */

alter table public.subscriptions
  add column if not exists tier text check (tier in ('starter', 'plus', 'premium')),
  add column if not exists selling_unlocked boolean not null default false;

-- Free months: from the moment the account was created.
create or replace function public.free_period_end(p_uid uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select created_at + interval '2 months' from auth.users where id = p_uid;
$$;
revoke execute on function public.free_period_end(uuid) from public, anon;
grant execute on function public.free_period_end(uuid) to authenticated, service_role;

/* ---------------------------- limits ---------------------------- */

create or replace function public.plan_limits(kind public.page_kind, p_plan public.plan, p_tier text)
returns table (photos int, reels int, top boolean) language sql immutable as $$
  select
    case
      when p_plan = 'trial' then 1000          -- "no quota" in the free months (a cap against abuse)
      when p_plan = 'basic' then 5             -- no plan: the page stays up with 5 photos
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 50 when 'plus' then 30 else 15 end
      else case coalesce(p_tier, 'starter') when 'premium' then 60 when 'plus' then 25 else 15 end
    end,
    case
      when p_plan = 'trial' then 50
      when p_plan = 'basic' then 0
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 10 when 'plus' then 3 else 0 end
      else case coalesce(p_tier, 'starter') when 'premium' then 15 when 'plus' then 5 else 1 end
    end,
    p_plan = 'paid' and kind = 'photographer' and coalesce(p_tier, '') = 'premium';
$$;

create or replace function public.photo_limit(kind public.page_kind, pid text)
returns int language sql stable security definer set search_path = public as $$
  select (public.plan_limits(kind, coalesce(s.plan, 'basic'), s.tier)).photos
  from (select 1) one left join subscriptions s on s.page_kind = kind and s.page_id = pid;
$$;

create or replace function public.reel_limit(kind public.page_kind, pid text)
returns int language sql stable security definer set search_path = public as $$
  select (public.plan_limits(kind, coalesce(s.plan, 'basic'), s.tier)).reels
  from (select 1) one left join subscriptions s on s.page_kind = kind and s.page_id = pid;
$$;

/* ---------------------------- reels (links) ---------------------------- */

create table if not exists public.page_reels (
  id uuid primary key default gen_random_uuid(),
  page_kind public.page_kind not null,
  page_id text not null,
  owner_id uuid references auth.users (id) on delete cascade,
  url text not null check (
    char_length(url) <= 300 and
    url ~* '^https://([a-z0-9-]+\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)/[^\s]+$'
  ),
  published boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists page_reels_page_idx on public.page_reels (page_kind, page_id, position);
alter table public.page_reels enable row level security;

create policy page_reels_read on public.page_reels for select using (
  (published and public.page_status(page_kind, page_id) = 'published')
  or owner_id = auth.uid() or public.is_admin()
);
create policy page_reels_insert on public.page_reels for insert to authenticated
  with check (public.page_owner(page_kind::text, page_id) = auth.uid() or public.is_admin());
create policy page_reels_update on public.page_reels for update to authenticated
  using (owner_id = auth.uid() or public.is_admin());
create policy page_reels_delete on public.page_reels for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());
grant select on public.page_reels to anon, authenticated;
grant insert, update, delete on public.page_reels to authenticated;

create or replace function public.guard_reel()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  used int;
  lim int;
begin
  if auth.uid() is not null and not public.is_admin() then
    if public.page_owner(new.page_kind::text, new.page_id) is distinct from auth.uid() then
      raise exception 'Not your page' using errcode = '42501';
    end if;
    new.owner_id := auth.uid();
  end if;
  if not new.published then return new; end if;
  if tg_op = 'UPDATE' and old.published then return new; end if;
  perform pg_advisory_xact_lock(hashtext('reels:' || new.page_kind::text || ':' || new.page_id));
  select count(*) into used from page_reels
    where page_kind = new.page_kind and page_id = new.page_id and published and id <> new.id;
  lim := public.reel_limit(new.page_kind, new.page_id);
  if used >= lim then
    raise exception 'REEL_LIMIT: this page can show up to % reels', lim using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists t_page_reels_guard on public.page_reels;
create trigger t_page_reels_guard before insert or update on public.page_reels
  for each row execute function public.guard_reel();

/* ---------------------------- keeping within the plan ---------------------------- */

-- Photos and reels over the page's current limit go back to draft (the owner keeps them).
create or replace function public.enforce_limits(kind public.page_kind, pid text)
returns void language plpgsql security definer set search_path = public as $$
declare
  ph int := public.photo_limit(kind, pid);
  rl int := public.reel_limit(kind, pid);
begin
  update portfolio_photos p set published = false
  from (select id, row_number() over (order by position, created_at) as rn
        from portfolio_photos where page_kind = kind and page_id = pid and published) r
  where p.id = r.id and r.rn > ph;
  update page_reels p set published = false
  from (select id, row_number() over (order by position, created_at) as rn
        from page_reels where page_kind = kind and page_id = pid and published) r
  where p.id = r.id and r.rn > rl;
end $$;

-- No plan: back to Basic (5 photos, no reels, no selling).
create or replace function public.enforce_basic(kind public.page_kind, pid text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update subscriptions set plan = 'basic', tier = null, selling_unlocked = false, updated_at = now()
    where page_kind = kind and page_id = pid;
  perform public.enforce_limits(kind, pid);
end $$;

/* ---------------------------- free months for everyone ---------------------------- */

-- A new page starts its free months at once (they end 2 months after the account was made).
create or replace function public.ensure_subscription()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  fin timestamptz := public.free_period_end(new.owner_id);
  free boolean := coalesce(fin > now(), false);  -- pages made by admins have no owner yet
begin
  insert into subscriptions (page_kind, page_id, owner_id, plan, trial_used, trial_start, trial_end)
  values (tg_argv[0]::public.page_kind, new.id, new.owner_id,
          case when free then 'trial'::public.plan else 'basic'::public.plan end,
          free, case when free then now() end, case when free then fin end)
  on conflict do nothing;
  return new;
end $$;

-- Pages made before this rule: those still inside their first 2 months get them now.
update subscriptions s set plan = 'trial', trial_used = true, trial_start = coalesce(s.trial_start, now()),
  trial_end = u.created_at + interval '2 months', updated_at = now()
from auth.users u
where u.id = s.owner_id and s.plan = 'basic' and u.created_at + interval '2 months' > now();

-- The old "Start free trial" button: the free months are automatic now, so it just reports them.
create or replace function public.start_trial(kind public.page_kind, pid text)
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare
  s public.subscriptions;
begin
  if public.page_owner(kind::text, pid) is distinct from auth.uid() then
    raise exception 'Not your page' using errcode = '42501';
  end if;
  select * into s from subscriptions where page_kind = kind and page_id = pid;
  if s.plan = 'trial' then return s; end if;
  raise exception 'TRIAL_USED: the free months are over for this account' using errcode = 'P0001';
end $$;

/* ---------------------------- selling ---------------------------- */

create or replace function public.can_sell(kind public.page_kind, pid text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from subscriptions s
    where s.page_kind = kind and s.page_id = pid and (
      (s.plan = 'paid' and (s.current_period_end is null or s.current_period_end > now()))
      or (s.plan = 'trial' and s.selling_unlocked)
    )
  );
$$;

/* ---------------------------- top of search ---------------------------- */

drop view if exists public.pro_pages;
create view public.pro_pages with (security_barrier) as
  select s.page_kind::text as page_kind, s.page_id,
         case s.page_kind when 'photographer' then coalesce(p.featured, true) else coalesce(st.featured, true) end as featured,
         (public.plan_limits(s.page_kind, s.plan, s.tier)).top as top
  from public.subscriptions s
  left join public.photographers p on s.page_kind = 'photographer' and p.id = s.page_id
  left join public.studios st on s.page_kind = 'studio' and st.id = s.page_id
  where s.plan in ('trial', 'paid');
grant select on public.pro_pages to anon, authenticated;

/* ---------------------------- listing credits ($5 a post) ---------------------------- */

create table if not exists public.listing_credits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  credits int not null default 0 check (credits >= 0),
  updated_at timestamptz not null default now()
);
alter table public.listing_credits enable row level security;
create policy listing_credits_mine on public.listing_credits for select using (user_id = auth.uid() or public.is_admin());
grant select on public.listing_credits to authenticated;

alter table public.places add column if not exists listing_paid boolean not null default false;

-- An owner's listing uses one credit the first time it is sent for review.
create or replace function public.charge_listing()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  left_ int;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  -- Only this trigger marks a listing paid: the owner cannot set or clear it.
  new.listing_paid := case when tg_op = 'UPDATE' then old.listing_paid else false end;
  -- Any status but draft counts as sending it (guard_place turns 'live' into 'under_review' after this).
  if new.listing_paid or new.owner_id is null or new.status = 'draft' then return new; end if;
  update listing_credits set credits = credits - 1, updated_at = now()
    where user_id = auth.uid() and credits > 0 returning credits into left_;
  if left_ is null then
    raise exception 'LISTING_NEEDS_CREDIT: posting a listing costs one listing credit' using errcode = 'P0001';
  end if;
  new.listing_paid := true;
  return new;
end $$;

drop trigger if exists t_places_charge on public.places;
create trigger t_places_charge before insert or update on public.places
  for each row execute function public.charge_listing();

-- Listings already sent before this rule count as paid.
update places set listing_paid = true where owner_id is not null and status <> 'draft';

/* ---------------------------- store purchases ---------------------------- */

-- One row per store event, so a repeated webhook never gives a credit twice.
create table if not exists public.store_purchases (
  event_id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  created_at timestamptz not null default now()
);
alter table public.store_purchases enable row level security;

-- One-time products: snapspotter_<kind>_sell_unlock ($10) and snapspotter_listing_post ($5).
create or replace function public.apply_store_purchase(p_uid uuid, p_event text, p_product text)
returns text language plpgsql security definer set search_path = public as $$
declare
  pid text;
  k public.page_kind;
begin
  insert into store_purchases (event_id, user_id, product_id) values (p_event, p_uid, p_product)
    on conflict do nothing;
  if not found then return 'duplicate'; end if;
  if p_product like '%listing%' then
    insert into listing_credits (user_id, credits) values (p_uid, 1)
      on conflict (user_id) do update set credits = listing_credits.credits + 1, updated_at = now();
    return 'ok';
  elsif p_product like '%sell_unlock%' then
    k := case when p_product like '%studio%' then 'studio' else 'photographer' end;
    pid := (case k when 'photographer' then 'ph-' else 'st-' end) || p_uid::text;
    update subscriptions set selling_unlocked = true, updated_at = now() where page_kind = k and page_id = pid;
    return case when found then 'ok' else 'no page' end;
  end if;
  return 'ignored';
end $$;
revoke execute on function public.apply_store_purchase(uuid, text, text) from public, anon, authenticated;
grant execute on function public.apply_store_purchase(uuid, text, text) to service_role;

-- Subscriptions: the product id names the plan level, e.g. snapspotter_photographer_plus.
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
  lvl text := case when p_product ilike '%premium%' then 'premium' when p_product ilike '%plus%' then 'plus' else 'starter' end;
begin
  if public.page_owner(p_kind::text, pid) is distinct from p_uid then
    return 'no page';  -- bought before creating the page; the app re-syncs when the page exists
  end if;
  insert into subscriptions (page_kind, page_id, owner_id) values (p_kind, pid, p_uid) on conflict do nothing;
  perform 1 from subscriptions where page_kind = p_kind and page_id = pid for update;

  if p_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT') then
    update subscriptions set plan = 'paid', tier = lvl, current_period_end = p_expires_at, billing_issue = false,
      billing_issue_at = null, will_renew = true, store = p_store, product_id = p_product, updated_at = now()
      where page_kind = p_kind and page_id = pid;
    perform public.enforce_limits(p_kind, pid);  -- a lower plan keeps fewer photos / reels on show
  elsif p_type = 'BILLING_ISSUE' then
    update subscriptions set billing_issue = true, billing_issue_at = now(), updated_at = now()
      where page_kind = p_kind and page_id = pid;
  elsif p_type = 'CANCELLATION' then
    update subscriptions set will_renew = false, updated_at = now() where page_kind = p_kind and page_id = pid;
  elsif p_type = 'EXPIRATION' then
    update subscriptions set billing_issue = false, billing_issue_at = null, current_period_end = p_expires_at,
      updated_at = now() where page_kind = p_kind and page_id = pid;
    perform public.enforce_basic(p_kind, pid);
  else
    return 'ignored';
  end if;
  return 'ok';
end $$;
revoke execute on function public.apply_store_event(uuid, public.page_kind, text, text, timestamptz, text, text) from public, anon, authenticated;
grant execute on function public.apply_store_event(uuid, public.page_kind, text, text, timestamptz, text, text) to service_role;

-- Daily job: free months that ended, and paid plans past their period (plus the stores'
-- grace period; manual plans have none), go back to Basic.
create or replace function public.expire_subscriptions()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select page_kind, page_id from subscriptions
    where (plan = 'trial' and trial_end < now())
       or (plan = 'paid' and current_period_end is not null and
           current_period_end < now() - case when store = 'manual' then interval '0' else interval '16 days' end)
  loop
    perform public.enforce_basic(r.page_kind, r.page_id);
    n := n + 1;
  end loop;
  return n;
end $$;

/* ---------------------------- admin: switch plans on by hand ---------------------------- */

-- Every photographer / studio page with its plan (Admin → Plans).
create or replace function public.admin_plans()
returns table (page_kind text, page_id text, name text, owner_name text, plan text, tier text,
               trial_end timestamptz, current_period_end timestamptz, store text, selling_unlocked boolean,
               listing_credits int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select s.page_kind::text, s.page_id, coalesce(p.name, st.name), pr.full_name, s.plan::text, s.tier,
           s.trial_end, s.current_period_end, s.store, s.selling_unlocked, coalesce(lc.credits, 0)
    from subscriptions s
    left join photographers p on s.page_kind = 'photographer' and p.id = s.page_id
    left join studios st on s.page_kind = 'studio' and st.id = s.page_id
    left join profiles pr on pr.id = s.owner_id
    left join listing_credits lc on lc.user_id = s.owner_id
    order by coalesce(p.name, st.name);
end $$;
grant execute on function public.admin_plans() to authenticated;

-- Paid outside the app (Whish, OMT, cash): give a plan level for some months (0 ends it).
create or replace function public.admin_set_plan(p_kind public.page_kind, p_page text, p_tier text, p_months int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_months <= 0 then
    perform public.enforce_basic(p_kind, p_page);
    return;
  end if;
  if p_tier not in ('starter', 'plus', 'premium') then raise exception 'Unknown plan level' using errcode = '22023'; end if;
  update subscriptions set plan = 'paid', tier = p_tier, store = 'manual', product_id = null, will_renew = false,
    current_period_end = greatest(now(), coalesce(current_period_end, now())) + make_interval(months => least(p_months, 24)),
    billing_issue = false, billing_issue_at = null, updated_at = now()
    where page_kind = p_kind and page_id = p_page;
  if not found then raise exception 'No such page' using errcode = '22023'; end if;
  perform public.enforce_limits(p_kind, p_page);
end $$;
grant execute on function public.admin_set_plan(public.page_kind, text, text, int) to authenticated;

create or replace function public.admin_set_selling(p_kind public.page_kind, p_page text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update subscriptions set selling_unlocked = p_on, updated_at = now() where page_kind = p_kind and page_id = p_page;
end $$;
grant execute on function public.admin_set_selling(public.page_kind, text, boolean) to authenticated;

create or replace function public.admin_add_listing_credits(p_user uuid, p_count int)
returns int language plpgsql security definer set search_path = public as $$
declare
  total int;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  insert into listing_credits (user_id, credits) values (p_user, greatest(p_count, 0))
    on conflict (user_id) do update set credits = greatest(listing_credits.credits + p_count, 0), updated_at = now()
    returning credits into total;
  return total;
end $$;
grant execute on function public.admin_add_listing_credits(uuid, int) to authenticated;

-- Admins look up a listing owner by email to give credits (location owners have no pro page).
create or replace function public.admin_find_user(p_email text)
returns table (user_id uuid, full_name text, credits int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select u.id, pr.full_name, coalesce(lc.credits, 0)
    from auth.users u left join profiles pr on pr.id = u.id left join listing_credits lc on lc.user_id = u.id
    where lower(u.email) = lower(trim(p_email));
end $$;
grant execute on function public.admin_find_user(text) to authenticated;

revoke execute on function public.enforce_limits(public.page_kind, text) from public, anon, authenticated;
revoke execute on function public.enforce_basic(public.page_kind, text) from public, anon, authenticated;
revoke execute on function public.charge_listing() from public, anon, authenticated;
revoke execute on function public.guard_reel() from public, anon, authenticated;
revoke execute on function public.ensure_subscription() from public, anon, authenticated;
