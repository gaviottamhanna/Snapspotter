/*
 * Public bucket for imported place photos (scripts/import_place_photos.ts) and the extra
 * credit fields the app shows: size, licence link and which site the photo came from.
 * Only the service role writes here; everyone can read.
 */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('place-photos', 'place-photos', true, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

alter table public.place_photos
  add column if not exists width int,
  add column if not exists height int,
  add column if not exists license_url text,
  add column if not exists source text check (source in ('wikimedia', 'unsplash', 'pexels'));
