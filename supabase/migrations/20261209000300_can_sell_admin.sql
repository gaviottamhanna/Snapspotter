-- The owner (admin) can try photo sales without paying; everyone else needs a paid plan.
create or replace function public.can_sell(kind public.page_kind, pid text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from subscriptions s
    where s.page_kind = kind and s.page_id = pid and s.plan = 'paid'
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;
