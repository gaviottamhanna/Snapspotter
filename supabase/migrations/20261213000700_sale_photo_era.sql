-- Owner (13 Dec 2026): photos for sale in two categories: old photos (archive, old Lebanon,
-- black and white) and new photos. The seller picks one; buyers filter by it.
alter table public.sale_photos add column if not exists era text not null default 'new' check (era in ('old', 'new'));
