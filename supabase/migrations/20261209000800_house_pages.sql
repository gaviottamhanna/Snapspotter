-- Owner (9 Dec 2026): "عمل لي future إلي إنه Gaviotto Studios فيه نزل عليه أنا everything يعني it's a pro لأنه هيدا إلي."
-- A "house" plan for SnapSpotter's own pages: no practical limit on photos or reels, selling on,
-- top of search, no end date. Only an admin can give it (admin_set_house).
alter table public.subscriptions drop constraint if exists subscriptions_tier_check;
alter table public.subscriptions add constraint subscriptions_tier_check check (tier in ('starter', 'plus', 'premium', 'house'));

create or replace function public.plan_limits(kind public.page_kind, p_plan public.plan, p_tier text)
returns table (photos int, reels int, top boolean) language sql immutable as $$
  select
    case
      when p_plan = 'paid' and p_tier = 'house' then 1000
      when p_plan in ('trial', 'basic') then 5
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 50 when 'plus' then 30 else 15 end
      else case coalesce(p_tier, 'starter') when 'premium' then 60 when 'plus' then 25 else 15 end
    end,
    case
      when p_plan = 'paid' and p_tier = 'house' then 100
      when p_plan = 'trial' then 1
      when p_plan = 'basic' then 0
      when kind = 'photographer' then case coalesce(p_tier, 'starter') when 'premium' then 10 when 'plus' then 3 else 0 end
      else case coalesce(p_tier, 'starter') when 'premium' then 15 when 'plus' then 5 else 1 end
    end,
    p_plan = 'paid' and (coalesce(p_tier, '') = 'house' or (kind = 'photographer' and coalesce(p_tier, '') = 'premium'));
$$;

create or replace function public.admin_set_house(p_kind public.page_kind, p_page text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_on then
    insert into subscriptions (page_kind, page_id, plan, tier, store, current_period_end, trial_used)
      values (p_kind, p_page, 'paid', 'house', 'manual', null, true)
    on conflict (page_kind, page_id) do update
      set plan = 'paid', tier = 'house', store = 'manual', current_period_end = null, billing_issue = false, updated_at = now();
  else
    perform public.admin_set_plan(p_kind, p_page, 'starter', 0);
  end if;
end $$;
revoke execute on function public.admin_set_house(public.page_kind, text, boolean) from public, anon;
grant execute on function public.admin_set_house(public.page_kind, text, boolean) to authenticated;
