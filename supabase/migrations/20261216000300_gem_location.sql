-- Owner (16 Dec 2026): Hidden Gems show on the app's map. The sender can add the exact spot
-- (Google Maps link or "I am there"); without it the gem shows at its region's centre.
alter table public.hidden_gems add column if not exists lat double precision check (lat is null or lat between 33.0 and 34.8);
alter table public.hidden_gems add column if not exists lng double precision check (lng is null or lng between 35.0 and 36.8);

drop function if exists public.public_gems();
create function public.public_gems()
returns table (id uuid, title text, region text, location text, description text, photo_url text, credit_name text, approved_at timestamptz, lat double precision, lng double precision)
language sql stable security definer set search_path = public as $$
  select g.id, g.title, g.region, g.location, g.description, g.photo_url,
         coalesce(nullif(btrim(p.full_name), ''), 'SnapSpotter'), g.reviewed_at, g.lat, g.lng
    from hidden_gems g left join profiles p on p.id = g.user_id
   where g.status = 'approved' and g.place_id is null
   order by g.reviewed_at desc nulls last
   limit 200
$$;
revoke execute on function public.public_gems() from public;
grant execute on function public.public_gems() to anon, authenticated;
