-- Owner (22 Dec 2026): the new location details are public with the rest of the listing.
create or replace view public.places_public as
 SELECT id,
    owner_id,
    name,
    region,
    type,
    description,
    access,
    price_kind,
    price_amount,
    hours,
    parking,
    max_people,
    rules,
    is_rental,
    hidden_gem,
    is_new,
    status,
    min_booking_hours,
    allows_commercial,
    allows_video,
    allows_crew,
    exact_location_visible,
        CASE
            WHEN ((access = 'private'::text) AND (NOT exact_location_visible) AND (owner_id IS DISTINCT FROM auth.uid()) AND (NOT is_admin())) THEN fuzz_coord(lat, (id || ':lat'::text))
            ELSE lat
        END AS lat,
        CASE
            WHEN ((access = 'private'::text) AND (NOT exact_location_visible) AND (owner_id IS DISTINCT FROM auth.uid()) AND (NOT is_admin())) THEN fuzz_coord(lng, (id || ':lng'::text))
            ELSE lng
        END AS lng,
    ((access = 'private'::text) AND (NOT exact_location_visible) AND (owner_id IS DISTINCT FROM auth.uid()) AND (NOT is_admin())) AS approximate,
    created_at,
    best_time,
    crowd,
    permit_note,
    hidden,
    name_ar,
    description_ar,
    rules_ar,
    best_time_ar,
    permit_note_ar,
    warning,
    warning_ar,
    slug,
    entry_status,
    entry_fee,
    entry_fee_ar,
    price_day,
    styles,
    environment,
    suitable_for,
    features,
    facilities,
    facilities_ar
   FROM places p
  WHERE (((status = 'live'::listing_status) AND (NOT hidden) AND ((owner_id IS NULL) OR is_active_user(owner_id))) OR (owner_id = auth.uid()) OR is_admin());
alter view public.places_public set (security_barrier = true);
