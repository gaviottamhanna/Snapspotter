-- Section 11: place texts in Arabic and English.
-- The English columns (name, description, rules, best_time, permit_note) stay as they are;
-- the app shows the *_ar version when it runs in Arabic and one exists.
-- Region, type and specialty names are fixed lists translated in the app (src/i18n).

alter table public.places
  add column name_ar text,
  add column description_ar text,
  add column rules_ar text,
  add column best_time_ar text,
  add column permit_note_ar text,
  add column warning text,
  add column warning_ar text;

-- Same view as in 20261205000700_trust_safety.sql, with the new columns added at the end
-- (create or replace keeps the policies that depend on the view).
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
  p.name_ar, p.description_ar, p.rules_ar, p.best_time_ar, p.permit_note_ar, p.warning, p.warning_ar
from public.places p
where (p.status = 'live' and not p.hidden and (p.owner_id is null or public.is_active_user(p.owner_id)))
   or p.owner_id = auth.uid() or public.is_admin();
grant select on public.places_public to anon, authenticated;
