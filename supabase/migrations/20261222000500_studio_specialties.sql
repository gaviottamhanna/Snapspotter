-- Owner (22 Dec 2026): studios get "type of shoot" like photographers, so Book a Shoot → Studios can filter by it.
alter table public.studios add column if not exists specialties text[] not null default '{}'
  check (cardinality(specialties) <= 12);
