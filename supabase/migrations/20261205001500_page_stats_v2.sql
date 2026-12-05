-- Section 8 analytics: page_stats also returns the rating of the period (reviews written in it)
-- and views per day, so the pro statistics screen can show change over time.
create or replace function public.page_stats(p_kind text, p_id text, p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  n_days int := greatest(1, least(p_days, 365));
  since timestamptz := now() - make_interval(days => n_days);
  result jsonb;
begin
  if public.page_owner(p_kind, p_id) is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Not your page' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'views', count(*) filter (where kind = 'view'),
    'visitors', count(distinct visitor) filter (where kind = 'view'),
    'whatsapp', count(*) filter (where kind = 'whatsapp'),
    'instagram', count(*) filter (where kind = 'instagram'),
    'inquiries', count(*) filter (where kind = 'inquiry'),
    'saves', count(*) filter (where kind = 'save'))
  into result
  from analytics_events where page_kind = p_kind and page_id = p_id and created_at >= since;
  return result || jsonb_build_object(
    'rating', (select average from review_stats where page_kind = p_kind and page_id = p_id),
    'reviews', coalesce((select count from review_stats where page_kind = p_kind and page_id = p_id), 0),
    'period_rating', (select round(avg(rating)::numeric, 2) from reviews
       where page_kind = p_kind and page_id = p_id and not hidden and created_at >= since),
    'period_reviews', (select count(*) from reviews
       where page_kind = p_kind and page_id = p_id and not hidden and created_at >= since),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'views', coalesce(v.n, 0)) order by d), '[]')
       from generate_series((now() at time zone 'Asia/Beirut')::date - (n_days - 1), (now() at time zone 'Asia/Beirut')::date, interval '1 day') d
       left join (select (created_at at time zone 'Asia/Beirut')::date as day, count(*) as n from analytics_events
                  where page_kind = p_kind and page_id = p_id and kind = 'view' and created_at >= since group by 1) v on v.day = d::date),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', source, 'count', n) order by n desc) from (
       select coalesce(source, 'other') as source, count(*) as n from analytics_events
       where page_kind = p_kind and page_id = p_id and kind = 'view' and created_at >= since group by 1 order by 2 desc limit 8) s), '[]'),
    'terms', coalesce((select jsonb_agg(jsonb_build_object('term', term, 'count', n) order by n desc) from (
       select term, count(*) as n from analytics_events
       where page_kind = p_kind and page_id = p_id and kind = 'view' and term is not null and term <> '' and created_at >= since
       group by 1 order by 2 desc limit 10) t), '[]'));
end $$;
grant execute on function public.page_stats(text, text, int) to authenticated;
