-- Owner (12 Dec 2026): a photographer with a studio, office or place shows its exact spot on Google Maps.
-- Same columns and rule as studios (20261212000100_studio_maps_link.sql); both optional.
alter table public.photographers add column maps_url text
  check (maps_url is null or (length(maps_url) <= 500 and maps_url ~* '^https://(maps\.app\.goo\.gl|goo\.gl/maps|(www\.)?google\.[a-z.]+/maps|maps\.google\.[a-z.]+)(/|\?)'));
alter table public.photographers add column pin_set boolean not null default false;
