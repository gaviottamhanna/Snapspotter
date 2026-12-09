-- Owner's list (9 Dec 2026, docs/owner-places-2026-12-09.md): entry price per adult, and
-- whether a place is free to visit or its price still needs checking.
alter table public.places
  add column if not exists entry_status text check (entry_status in ('free', 'paid', 'check')),
  add column if not exists entry_fee text check (char_length(entry_fee) <= 200),
  add column if not exists entry_fee_ar text check (char_length(entry_fee_ar) <= 200);

-- Same view as before, with the three new columns last.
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
  p.name_ar, p.description_ar, p.rules_ar, p.best_time_ar, p.permit_note_ar, p.warning, p.warning_ar, p.slug,
  p.entry_status, p.entry_fee, p.entry_fee_ar
from public.places p
where (p.status = 'live' and not p.hidden and (p.owner_id is null or public.is_active_user(p.owner_id)))
   or p.owner_id = auth.uid() or public.is_admin();
grant select on public.places_public to anon, authenticated;
