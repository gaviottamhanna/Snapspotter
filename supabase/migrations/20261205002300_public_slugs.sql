-- Section 9 "Public web pages": short links made from names, for Instagram bios and Google.
--   snapspotter.app/p/<slug>      photographers and studios (one shared list, so a link is never ambiguous)
--   snapspotter.app/place/<slug>  places
-- A slug is made from the name when the page is created (rami-haddad, rami-haddad-2…), stays the same
-- when the name changes (links already shared keep working), and can't be edited by users.

create or replace function public.slugify(t text)
returns text language sql immutable parallel safe set search_path = public as $$
  select trim(both '-' from left(regexp_replace(
    translate(lower(coalesce(t, '')), 'àáâãäåèéêëìíîïòóôõöùúûüýÿçñ', 'aaaaaaeeeeiiiiooooouuuuyycn'),
    '[^a-z0-9]+', '-', 'g'), 60));
$$;

alter table public.photographers add column slug text unique;
alter table public.studios add column slug text unique;
alter table public.places add column slug text unique;

-- A free slug for this kind of page: the name, else "photographer" / "studio" / "place" (Arabic-only names),
-- with -2, -3… when taken. Photographers and studios share one list.
create or replace function public.free_slug(p_kind text, p_name text, p_id text)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  base text := nullif(public.slugify(p_name), '');
  cand text;
  n int := 1;
begin
  if base is null or base ~ '^[0-9-]+$' then base := p_kind; end if;
  cand := base;
  loop
    if p_kind = 'place' then
      exit when not exists (select 1 from places where slug = cand and id <> p_id);
    else
      exit when not exists (select 1 from photographers where slug = cand and id <> p_id)
            and not exists (select 1 from studios where slug = cand and id <> p_id);
    end if;
    n := n + 1;
    cand := base || '-' || n;
  end loop;
  return cand;
end $$;
revoke execute on function public.free_slug(text, text, text) from public, anon, authenticated;

create or replace function public.set_slug()
returns trigger language plpgsql security definer set search_path = public as $$
declare kind text := case tg_table_name when 'photographers' then 'photographer' when 'studios' then 'studio' else 'place' end;
begin
  -- auth.uid() is empty for the server (service key, migrations); a signed-in non-admin is a user.
  if tg_op = 'UPDATE' and new.slug is distinct from old.slug and auth.uid() is not null and not public.is_admin() then
    new.slug := old.slug; -- users can't change their link; admins can
  end if;
  if new.slug is null then new.slug := public.free_slug(kind, new.name, new.id); end if;
  return new;
end $$;
create trigger photographers_slug before insert or update on public.photographers for each row execute function public.set_slug();
create trigger studios_slug before insert or update on public.studios for each row execute function public.set_slug();
create trigger places_slug before insert or update on public.places for each row execute function public.set_slug();

-- Pages already there get theirs (oldest first keeps the plain name).
do $$
declare r record;
begin
  for r in select id, name from photographers where slug is null order by created_at loop
    update photographers set slug = public.free_slug('photographer', r.name, r.id) where id = r.id;
  end loop;
  for r in select id, name from studios where slug is null order by created_at loop
    update studios set slug = public.free_slug('studio', r.name, r.id) where id = r.id;
  end loop;
  for r in select id, name from places where slug is null order by created_at loop
    update places set slug = public.free_slug('place', r.name, r.id) where id = r.id;
  end loop;
end $$;

-- The app reads places through this view: add the slug (same columns as before, slug last).
create or replace view public.places_public
with (security_barrier = true) as
select
  p.id, p.owner_id, p.name, p.region, p.type, p.description, p.access, p.price_kind, p.price_amount,
  p.hours, p.parking, p.max_people, p.rules, p.is_rental, p.hidden_gem, p.is_new, p.status,
  p.min_booking_hours, p.allows_commercial, p.allows_video, p.allows_crew, p.exact_location_visible,
  case when p.access = 'private' and not p.exact_location_visible
            and p.owner_id is distinct from auth.uid() and not public.is_admin()
       then public.fuzz_coord(p.lat, p.id || ':lat') else p.lat end as lat,
  case when p.access = 'private' and not p.exact_location_visible
            and p.owner_id is distinct from auth.uid() and not public.is_admin()
       then public.fuzz_coord(p.lng, p.id || ':lng') else p.lng end as lng,
  (p.access = 'private' and not p.exact_location_visible
     and p.owner_id is distinct from auth.uid() and not public.is_admin()) as approximate,
  p.created_at,
  p.best_time, p.crowd, p.permit_note, p.hidden,
  p.name_ar, p.description_ar, p.rules_ar, p.best_time_ar, p.permit_note_ar, p.warning, p.warning_ar, p.slug
from public.places p
where (p.status = 'live' and not p.hidden and (p.owner_id is null or public.is_active_user(p.owner_id)))
   or p.owner_id = auth.uid() or public.is_admin();
grant select on public.places_public to anon, authenticated;
