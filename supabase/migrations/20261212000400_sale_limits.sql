-- Owner (12 Dec 2026): how many photos a page can have for sale at once.
-- Photographer and studio plans: Starter 3, Plus 10, Premium unlimited (SnapSpotter's own pages too).
-- Free months with the $10 selling unlock: 3 (owner skipped this question; easy to change here).
-- Counts photos that are processing or listed; hidden and sold ones don't count.

create or replace function public.sale_limit(kind public.page_kind, pid text)
returns int language sql stable security definer set search_path = public as $$
  select case
    when public.is_admin() then null
    when s.plan = 'paid' and (s.current_period_end is null or s.current_period_end > now()) then
      case coalesce(s.tier, 'starter') when 'premium' then null when 'house' then null when 'plus' then 10 else 3 end
    when s.plan = 'trial' and s.selling_unlocked then 3
    else 0
  end
  from (select 1) one
  left join subscriptions s on s.page_kind = kind and s.page_id = pid;
$$;
grant execute on function public.sale_limit(public.page_kind, text) to authenticated, service_role;
revoke execute on function public.sale_limit(public.page_kind, text) from public, anon;

create or replace function public.check_sale_limit(kind public.page_kind, pid text, skip uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  lim int := public.sale_limit(kind, pid);
  used int;
begin
  if lim is null then return; end if;
  select count(*) into used from sale_photos
    where page_kind = kind and page_id = pid and status in ('processing', 'listed') and id is distinct from skip;
  if used >= lim then
    raise exception 'SALE_LIMIT %', lim using errcode = '42501';
  end if;
end $$;
revoke execute on function public.check_sale_limit(public.page_kind, text, uuid) from public, anon, authenticated;

-- Same guard as 20261209000200_jobs_and_sales.sql, plus the plan's limit.
create or replace function public.guard_sale_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.admin_or_server() then return new; end if;
  if tg_op = 'INSERT' then
    perform public.check_sale_limit(new.page_kind, new.page_id, null);
    new.preview_url := null;
    new.original_sha256 := null;
    new.status := 'processing';
    return new;
  end if;
  new.owner_id := old.owner_id;
  new.page_kind := old.page_kind;
  new.page_id := old.page_id;
  new.original_path := old.original_path;
  new.source_path := old.source_path;
  new.preview_url := old.preview_url;
  new.original_sha256 := old.original_sha256;
  new.created_at := old.created_at;
  if old.status = 'processing' then new.status := 'processing'; end if;
  if new.status = 'processing' and old.status <> 'processing' then new.status := old.status; end if;
  -- Listing again needs a paid plan that is still running, and room under its limit.
  if new.status = 'listed' and old.status <> 'listed' then
    if not public.can_sell(new.page_kind, new.page_id) then
      raise exception 'SELL_NEEDS_PLAN' using errcode = '42501';
    end if;
    perform public.check_sale_limit(new.page_kind, new.page_id, new.id);
  end if;
  return new;
end $$;
revoke execute on function public.guard_sale_photo() from public, anon, authenticated;
