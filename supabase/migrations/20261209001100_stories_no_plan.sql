-- Owner (9 Dec 2026): "Don't put stories included subscription keep it same Instagram"
-- Stories are free for every page, like Instagram: no plan needed. Only a spam guard of 100 a day.
create or replace function public.story_limit(p_kind text, p_id text)
returns int language sql stable security definer set search_path = public as $$
  select 100;
$$;
