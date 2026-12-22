-- Owner (16 Dec 2026, confirmed 22 Dec "Let's do them"): plans for film makers and agencies.
-- Film makers: same prices as studios ($25/$35/$50), products snapspotter_filmmaker_<tier>; their page is
-- a photographer page (category filmmaking), so they use page_kind 'photographer' and its limits.
-- Agencies: same prices as studios, products snapspotter_agency_<tier>; limits like studios; Premium = no
-- limits + blue tick + top of the Agencies list; 2 free months like everyone.
alter type public.page_kind add value if not exists 'agency';

create or replace function public.page_owner(kind text, page_id text)
 returns uuid language sql stable security definer set search_path to 'public' as $$
  select case kind
  when 'photographer' then (select owner_id from photographers where id = page_id)
  when 'studio' then (select owner_id from studios where id = page_id)
  when 'studio_rental' then (select owner_id from studios where id = page_id)
  when 'studio_session' then (select owner_id from studios where id = page_id)
  when 'creator' then (select owner_id from creators where id = page_id)
  when 'collaboration' then (select owner_id from creators where id = page_id)
  when 'place' then (select owner_id from places where id = page_id)
  when 'location' then (select owner_id from places where id = page_id)
  when 'agency' then (select owner_id from agencies where id::text = page_id)
  end;
$$;

-- Agencies count like studios; an agency on Premium has no practical limit and comes first.
create or replace function public.plan_limits(kind page_kind, p_plan plan, p_tier text)
 returns table(photos integer, reels integer, top boolean) language sql immutable as $$
  select
    case
      when p_plan = 'paid' and p_tier = 'house' then 1000
      when p_plan = 'paid' and kind = 'agency' and p_tier = 'premium' then 1000
      when p_plan in ('trial', 'basic') then 5
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 50 when 'plus' then 30 else 15 end
      else case coalesce(p_tier, 'starter') when 'premium' then 60 when 'plus' then 25 else 15 end
    end,
    case
      when p_plan = 'paid' and p_tier = 'house' then 100
      when p_plan = 'paid' and kind = 'agency' and p_tier = 'premium' then 100
      when p_plan = 'trial' then 1
      when p_plan = 'basic' then 0
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 10 when 'plus' then 3 else 0 end
      else case coalesce(p_tier, 'starter') when 'premium' then 15 when 'plus' then 5 else 1 end
    end,
    p_plan = 'paid' and (coalesce(p_tier, '') = 'house' or (kind in ('photographer', 'agency') and coalesce(p_tier, '') = 'premium'));
$$;

-- Every agency page gets a subscription row (free months, then basic), like studios.
drop trigger if exists t_agencies_sub on public.agencies;
create trigger t_agencies_sub after insert on public.agencies for each row execute function public.ensure_subscription('agency');
insert into public.subscriptions (page_kind, page_id, owner_id, plan, trial_used, trial_start, trial_end)
select 'agency', a.id::text, a.owner_id,
       case when public.free_period_end(a.owner_id) > now() then 'trial'::plan else 'basic'::plan end,
       public.free_period_end(a.owner_id) > now(), case when public.free_period_end(a.owner_id) > now() then now() end,
       case when public.free_period_end(a.owner_id) > now() then public.free_period_end(a.owner_id) end
from public.agencies a on conflict do nothing;

-- Work photos on an agency page follow its plan (never fewer than the 6 allowed before).
alter table public.agencies drop constraint if exists agencies_photos_check;
alter table public.agencies add constraint agencies_photos_check check (cardinality(photos) <= 1000);
create or replace function public.guard_agency_photos() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare lim int;
begin
  select greatest(6, (public.plan_limits('agency', s.plan, s.tier)).photos) into lim
    from subscriptions s where s.page_kind = 'agency' and s.page_id = new.id::text;
  if cardinality(new.photos) > coalesce(lim, 6) and (tg_op = 'INSERT' or cardinality(new.photos) > cardinality(old.photos)) then
    raise exception 'PHOTO_LIMIT: your plan allows % photos', coalesce(lim, 6) using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists t_agencies_photos on public.agencies;
create trigger t_agencies_photos before insert or update of photos on public.agencies for each row execute function public.guard_agency_photos();

-- Store events: an agency's page is found by its owner (one agency page per account).
create or replace function public.apply_store_event(p_uid uuid, p_kind page_kind, p_type text, p_period_type text, p_expires_at timestamp with time zone, p_store text, p_product text)
 returns text language plpgsql security definer set search_path to 'public' as $$
declare
  pid text := case p_kind when 'photographer' then 'ph-' || p_uid::text when 'studio' then 'st-' || p_uid::text
              else (select id::text from agencies where owner_id = p_uid limit 1) end;
  lvl text := case when p_product ilike '%premium%' then 'premium' when p_product ilike '%plus%' then 'plus' else 'starter' end;
begin
  if pid is null or public.page_owner(p_kind::text, pid) is distinct from p_uid then
    return 'no page';  -- bought before creating the page; the app re-syncs when the page exists
  end if;
  insert into subscriptions (page_kind, page_id, owner_id) values (p_kind, pid, p_uid) on conflict do nothing;
  perform 1 from subscriptions where page_kind = p_kind and page_id = pid for update;

  if p_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT') then
    update subscriptions set plan = 'paid', tier = lvl, current_period_end = p_expires_at, billing_issue = false,
      billing_issue_at = null, will_renew = true, store = p_store, product_id = p_product, updated_at = now()
      where page_kind = p_kind and page_id = pid;
    perform public.enforce_limits(p_kind, pid);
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

-- Admin → Plans lists agencies too.
create or replace function public.admin_plans()
 returns table(page_kind text, page_id text, name text, owner_name text, plan text, tier text, trial_end timestamp with time zone, current_period_end timestamp with time zone, store text, selling_unlocked boolean, listing_credits integer)
 language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select s.page_kind::text, s.page_id, coalesce(p.name, st.name, ag.name), pr.full_name, s.plan::text, s.tier,
           s.trial_end, s.current_period_end, s.store, s.selling_unlocked, coalesce(lc.credits, 0)
    from subscriptions s
    left join photographers p on s.page_kind = 'photographer' and p.id = s.page_id
    left join studios st on s.page_kind = 'studio' and st.id = s.page_id
    left join agencies ag on s.page_kind = 'agency' and ag.id::text = s.page_id
    left join profiles pr on pr.id = s.owner_id
    left join listing_credits lc on lc.user_id = s.owner_id
    order by coalesce(p.name, st.name, ag.name);
end $$;
