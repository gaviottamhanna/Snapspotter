-- Owner (12 Dec 2026): pages on the Premium plan get a blue tick beside their name.
-- pro_pages gains "premium": a paid Premium plan (SnapSpotter's own 'house' pages too).
create or replace view public.pro_pages with (security_barrier) as
  select s.page_kind::text as page_kind, s.page_id,
         case s.page_kind when 'photographer' then coalesce(p.featured, true) else coalesce(st.featured, true) end as featured,
         (public.plan_limits(s.page_kind, s.plan, s.tier)).top as top,
         (s.plan = 'paid' and s.tier in ('premium', 'house')) as premium
  from public.subscriptions s
  left join public.photographers p on s.page_kind = 'photographer' and p.id = s.page_id
  left join public.studios st on s.page_kind = 'studio' and st.id = s.page_id
  where s.plan in ('trial', 'paid');
grant select on public.pro_pages to anon, authenticated;
