-- Owner (12 Dec 2026): no page may be shown without a name. Drafts may stay unnamed while being filled in.
alter table public.photographers add constraint photographers_published_has_name check (status <> 'published' or length(btrim(coalesce(name, ''))) > 0);
alter table public.studios add constraint studios_published_has_name check (status <> 'published' or length(btrim(coalesce(name, ''))) > 0);
alter table public.places add constraint places_live_has_name check (status <> 'live' or length(btrim(coalesce(name, ''))) > 0);
