/*
 * Imported place photos (scripts/import_place_photos.ts): one row per source page, so the
 * importer can run again without duplicates. Credits must be complete for imported photos.
 */
create unique index if not exists place_photos_source_idx on public.place_photos (place_id, source_url);

alter table public.place_photos add constraint place_photos_credit check (
  source_url is null or (author is not null and license is not null)
);
