-- WhatsApp numbers (Lebanese mobiles, stored as 961XXXXXXXX) and Instagram usernames.
-- The app normalizes input; these checks stop bad values from other clients.

do $$
declare t text;
begin
  foreach t in array array['photographers', 'studios', 'creators', 'places'] loop
    execute format('alter table public.%I add column if not exists whatsapp text', t);
    execute format('alter table public.%I add column if not exists instagram text', t);
    execute format($c$alter table public.%I add constraint %I check (whatsapp is null or whatsapp ~ '^961(3[0-9]{6}|(70|71|76|78|79|81)[0-9]{6})$')$c$, t, t || '_whatsapp_format');
    execute format($c$alter table public.%I add constraint %I check (instagram is null or instagram ~ '^[a-z0-9._]{1,30}$')$c$, t, t || '_instagram_format');
  end loop;
end $$;

-- places_public lists its columns, so add the new ones to the view.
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
  p.whatsapp,
  p.instagram
from public.places p
where p.status = 'live' or p.owner_id = auth.uid() or public.is_admin();
