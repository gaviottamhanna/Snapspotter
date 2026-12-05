-- Sign-ups per day are counted in Lebanon days (Asia/Beirut), like the app's date axis.
-- Same function as in 20261205000700_trust_safety.sql otherwise.
create or replace function public.admin_analytics(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users_by_role', (select coalesce(jsonb_object_agg(role, n), '{}') from (
        select unnest(roles) as role, count(*) as n from profiles group by 1) r),
    'users', (select count(*) from profiles),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'count', n) order by d), '[]') from (
        select (created_at at time zone 'Asia/Beirut')::date as d, count(*) as n from profiles where created_at >= since group by 1) s),
    'top_pages', (select coalesce(jsonb_agg(jsonb_build_object('kind', page_kind, 'id', page_id, 'views', n) order by n desc), '[]') from (
        select page_kind, page_id, count(*) as n from analytics_events where kind = 'view' and created_at >= since
        group by 1, 2 order by 3 desc limit 10) t),
    'top_searches', (select coalesce(jsonb_agg(jsonb_build_object('term', term, 'count', n) order by n desc), '[]') from (
        select term, count(*) as n from analytics_events where kind = 'search' and term is not null and term <> '' and created_at >= since
        group by 1 order by 2 desc limit 15) t),
    'top_regions', (select coalesce(jsonb_agg(jsonb_build_object('region', region, 'count', n) order by n desc), '[]') from (
        select region, count(*) as n from analytics_events where region is not null and created_at >= since
        group by 1 order by 2 desc limit 10) t),
    'features', (select coalesce(jsonb_object_agg(source, n), '{}') from (
        select source, count(*) as n from analytics_events where kind = 'feature' and created_at >= since group by 1) f),
    'whatsapp_taps', (select count(*) from analytics_events where kind = 'whatsapp' and created_at >= since),
    'inquiries', (select count(*) from analytics_events where kind = 'inquiry' and created_at >= since),
    'reports_open', (select count(*) from reports where status = 'open'),
    'reports', (select count(*) from reports where created_at >= since),
    'verification_queue', (select count(*) from verifications where status = 'pending'));
end $$;
