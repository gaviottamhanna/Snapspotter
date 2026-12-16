-- Owner (16 Dec 2026): approved Hidden Gems show in Explore's Hidden Gems row with "Photo: <name>".
-- Later the admin can turn one into a full place; place_id then hides it from this list.
alter table public.hidden_gems add column if not exists place_id text references public.places (id) on delete set null;

create or replace function public.public_gems()
returns table (id uuid, title text, region text, location text, description text, photo_url text, credit_name text, approved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.title, g.region, g.location, g.description, g.photo_url,
         coalesce(nullif(btrim(p.full_name), ''), 'SnapSpotter'), g.reviewed_at
    from hidden_gems g left join profiles p on p.id = g.user_id
   where g.status = 'approved' and g.place_id is null
   order by g.reviewed_at desc nulls last
   limit 50
$$;
revoke execute on function public.public_gems() from public;
grant execute on function public.public_gems() to anon, authenticated;
