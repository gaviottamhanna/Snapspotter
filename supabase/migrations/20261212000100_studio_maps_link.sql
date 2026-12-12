-- Owner (12 Dec 2026): a studio page needs its location, so people can open it in Google Maps.
-- maps_url: the studio's own Google Maps link (optional). pin_set: lat/lng is the studio's real
-- spot (from "Use my current location" or the link), not just the centre of its region.
alter table public.studios add column maps_url text
  check (maps_url is null or (length(maps_url) <= 500 and maps_url ~* '^https://(maps\.app\.goo\.gl|goo\.gl/maps|(www\.)?google\.[a-z.]+/maps|maps\.google\.[a-z.]+)(/|\?)'));
alter table public.studios add column pin_set boolean not null default false;
