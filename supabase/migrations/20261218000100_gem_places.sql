-- Owner (18 Dec 2026): Hidden Gems become full places (like Raouche), with details; the person
-- sharing a gem must give details about it (how to get there, best time, entry).
-- 1. Detail columns on hidden_gems (required for new gems by a trigger; old gems keep nulls).
-- 2. public_gems / admin_gems return the details.
-- 3. admin_gem_to_place: the admin turns an approved gem into a live official place, copies its photo
--    with the sender's credit and links the gem (place_id hides it from public_gems).

alter table public.hidden_gems
  add column if not exists how_to_get text check (char_length(how_to_get) <= 1000),
  add column if not exists best_time text check (char_length(best_time) <= 200),
  add column if not exists entry text check (entry in ('free', 'paid', 'unknown')),
  add column if not exists entry_fee text check (char_length(entry_fee) <= 100),
  add column if not exists parking text check (parking in ('yes', 'no', 'unknown')),
  add column if not exists tips text check (char_length(tips) <= 1000);

create or replace function public.guard_gem_details() returns trigger
language plpgsql set search_path = public as $$
begin
  if char_length(btrim(coalesce(new.how_to_get, ''))) < 10
     or char_length(btrim(coalesce(new.best_time, ''))) < 2
     or new.entry is null then
    raise exception 'GEM_DETAILS_NEEDED: how to get there, best time and entry are required' using errcode = 'P0001';
  end if;
  if new.entry <> 'paid' then new.entry_fee := null; end if;
  return new;
end $$;
drop trigger if exists hidden_gems_details on public.hidden_gems;
create trigger hidden_gems_details before insert on public.hidden_gems
  for each row execute function public.guard_gem_details();

drop function if exists public.public_gems();
create function public.public_gems()
returns table (id uuid, title text, region text, location text, description text, photo_url text, credit_name text,
               approved_at timestamptz, lat double precision, lng double precision,
               how_to_get text, best_time text, entry text, entry_fee text, parking text, tips text)
language sql stable security definer set search_path = public as $$
  select g.id, g.title, g.region, g.location, g.description, g.photo_url,
         coalesce(nullif(btrim(p.full_name), ''), 'SnapSpotter'), g.reviewed_at, g.lat, g.lng,
         g.how_to_get, g.best_time, g.entry, g.entry_fee, g.parking, g.tips
    from hidden_gems g left join profiles p on p.id = g.user_id
   where g.status = 'approved' and g.place_id is null
   order by g.reviewed_at desc nulls last
   limit 200
$$;
revoke execute on function public.public_gems() from public;
grant execute on function public.public_gems() to anon, authenticated;

drop function if exists public.admin_gems(text);
create function public.admin_gems(p_status text default 'pending')
returns table (id uuid, user_id uuid, user_name text, title text, region text, location text, description text,
               photo_url text, status text, created_at timestamptz, lat double precision, lng double precision,
               how_to_get text, best_time text, entry text, entry_fee text, parking text, tips text, place_id text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  return query
    select g.id, g.user_id, coalesce(pr.full_name, ''), g.title, g.region, g.location, g.description,
           g.photo_url, g.status, g.created_at, g.lat, g.lng,
           g.how_to_get, g.best_time, g.entry, g.entry_fee, g.parking, g.tips, g.place_id
      from hidden_gems g left join profiles pr on pr.id = g.user_id
     where g.status = p_status
     order by g.created_at
     limit 200;
end $$;
revoke execute on function public.admin_gems(text) from public, anon;
grant execute on function public.admin_gems(text) to authenticated;

create or replace function public.admin_gem_to_place(
  p_gem uuid, p_name text, p_name_ar text, p_type text, p_region text,
  p_description text, p_description_ar text, p_lat double precision, p_lng double precision,
  p_best_time text, p_best_time_ar text, p_hours text,
  p_entry_status text, p_entry_fee text, p_entry_fee_ar text, p_parking boolean,
  p_warning text, p_warning_ar text)
returns text language plpgsql security definer set search_path = public as $$
declare g hidden_gems; credit text; new_id text;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select * into g from hidden_gems where id = p_gem for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if g.status <> 'approved' then raise exception 'GEM_NOT_APPROVED' using errcode = 'P0001'; end if;
  if g.place_id is not null then raise exception 'GEM_ALREADY_PLACE' using errcode = 'P0001'; end if;
  if char_length(btrim(coalesce(p_name, ''))) < 2 then raise exception 'NAME_NEEDED' using errcode = '22023'; end if;
  if p_lat is null or p_lng is null or p_lat not between 33.0 and 34.8 or p_lng not between 35.0 and 36.8 then
    raise exception 'LOCATION_NEEDED: pick the place on the map (inside Lebanon)' using errcode = '22023';
  end if;
  if p_entry_status is not null and p_entry_status not in ('free', 'paid', 'check') then
    raise exception 'BAD_ENTRY' using errcode = '22023';
  end if;

  select coalesce(nullif(btrim(full_name), ''), 'SnapSpotter') into credit from profiles where id = g.user_id;
  new_id := 'gem-' || substr(replace(g.id::text, '-', ''), 1, 10);

  insert into places (id, owner_id, name, name_ar, region, type, description, description_ar, lat, lng,
                      best_time, best_time_ar, hours, entry_status, entry_fee, entry_fee_ar, parking,
                      warning, warning_ar, access, price_kind, hidden_gem, is_new, status)
  values (new_id, null, btrim(p_name), nullif(btrim(coalesce(p_name_ar, '')), ''),
          coalesce(nullif(btrim(coalesce(p_region, '')), ''), g.region, 'Lebanon'),
          coalesce(nullif(btrim(coalesce(p_type, '')), ''), 'Nature'),
          coalesce(nullif(btrim(coalesce(p_description, '')), ''), g.description),
          nullif(btrim(coalesce(p_description_ar, '')), ''), p_lat, p_lng,
          nullif(btrim(coalesce(p_best_time, '')), ''), nullif(btrim(coalesce(p_best_time_ar, '')), ''),
          nullif(btrim(coalesce(p_hours, '')), ''), p_entry_status,
          case when p_entry_status = 'paid' then nullif(btrim(coalesce(p_entry_fee, '')), '') end,
          case when p_entry_status = 'paid' then nullif(btrim(coalesce(p_entry_fee_ar, '')), '') end,
          p_parking, nullif(btrim(coalesce(p_warning, '')), ''), nullif(btrim(coalesce(p_warning_ar, '')), ''),
          'public', 'free', true, true, 'live');

  insert into place_photos (place_id, url, storage_path, author, license, source, uploaded_by, is_owner_upload, position, moderation)
  values (new_id, g.photo_url, g.photo_path, coalesce(credit, 'SnapSpotter'), 'SnapSpotter', 'community', g.user_id, false, 0, 'ok');

  update hidden_gems set place_id = new_id, lat = p_lat, lng = p_lng where id = g.id;
  return new_id;
end $$;
revoke execute on function public.admin_gem_to_place(uuid, text, text, text, text, text, text, double precision, double precision, text, text, text, text, text, text, boolean, text, text) from public, anon;
grant execute on function public.admin_gem_to_place(uuid, text, text, text, text, text, text, double precision, double precision, text, text, text, text, text, text, boolean, text, text) to authenticated;
