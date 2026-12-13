-- Owner (13 Dec 2026): on every place (a castle, etc.) anyone, maybe a photographer, can add photos.
-- We (admins) accept or decline each one, and an accepted photo is shown under the sender's name.
--
-- * The sender uploads to the "places" bucket under their own folder, then adds a row here (pending).
--   They must confirm they took the photo themselves and allow SnapSpotter to show it with their name.
-- * Only the sender and admins see a submission. At most 10 a day per person.
-- * review_place_photo (admins only): accept copies it to place_photos with the credit
--   (author = the name they gave, source 'community'); decline just marks it.

alter table public.place_photos drop constraint if exists place_photos_source_check;
alter table public.place_photos add constraint place_photos_source_check
  check (source in ('wikimedia', 'unsplash', 'pexels', 'community'));

create table public.place_photo_submissions (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.places (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  thumb_url text check (thumb_url ~ '^https://'),
  storage_path text not null,
  credit_name text not null check (char_length(btrim(credit_name)) between 2 and 60),
  note text check (char_length(note) <= 300),
  rights_confirmed boolean not null check (rights_confirmed),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  photo_id uuid references public.place_photos (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  -- The photo must be the sender's own upload in the places bucket.
  check (url like '%/storage/v1/object/public/places/' || storage_path)
);
create index place_photo_submissions_status_idx on public.place_photo_submissions (status, created_at);
create index place_photo_submissions_user_idx on public.place_photo_submissions (user_id, created_at desc);

alter table public.place_photo_submissions enable row level security;
create policy pps_select on public.place_photo_submissions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy pps_insert on public.place_photo_submissions for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'pending' and photo_id is null and reviewed_by is null
    and storage_path like auth.uid()::text || '/%'
    and exists (select 1 from public.places_public pp where pp.id = place_id)
  );
-- The sender can take back a photo that was not reviewed yet.
create policy pps_delete on public.place_photo_submissions for delete to authenticated
  using ((user_id = auth.uid() and status = 'pending') or public.is_admin());
grant select, insert, delete on public.place_photo_submissions to authenticated;

create or replace function public.guard_place_photo_submission()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then return new; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if (select count(*) from place_photo_submissions
        where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'TOO_MANY_PHOTOS' using errcode = 'P0001';
  end if;
  new.credit_name := btrim(new.credit_name);
  new.note := nullif(btrim(coalesce(new.note, '')), '');
  return new;
end $$;
create trigger place_photo_submissions_guard before insert on public.place_photo_submissions
  for each row execute function public.guard_place_photo_submission();

create or replace function public.review_place_photo(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare s place_photo_submissions; new_id uuid;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select * into s from place_photo_submissions where id = p_id for update;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if s.status <> 'pending' then raise exception 'ALREADY_REVIEWED' using errcode = 'P0001'; end if;
  if p_approve then
    insert into place_photos (place_id, url, thumb_url, storage_path, author, license, source, uploaded_by, is_owner_upload, position, moderation)
    values (s.place_id, s.url, s.thumb_url, s.storage_path, s.credit_name, 'SnapSpotter', 'community', s.user_id, false,
            coalesce((select max(position) + 1 from place_photos where place_id = s.place_id), 0), 'ok')
    returning id into new_id;
  end if;
  update place_photo_submissions
     set status = case when p_approve then 'approved' else 'declined' end,
         photo_id = new_id, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id;
end $$;
revoke execute on function public.review_place_photo(uuid, boolean) from public, anon;
grant execute on function public.review_place_photo(uuid, boolean) to authenticated;

-- Admin list: pending first, with the place's and the sender's names.
create or replace function public.admin_place_photo_submissions(p_status text default 'pending')
returns table (id uuid, place_id text, place_name text, user_id uuid, user_name text, url text, thumb_url text,
               credit_name text, note text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  return query
    select s.id, s.place_id, pl.name, s.user_id, pr.full_name, s.url, s.thumb_url, s.credit_name, s.note, s.status, s.created_at
      from place_photo_submissions s
      join places pl on pl.id = s.place_id
      left join profiles pr on pr.id = s.user_id
     where s.status = p_status
     order by s.created_at
     limit 200;
end $$;
revoke execute on function public.admin_place_photo_submissions(text) from public, anon;
grant execute on function public.admin_place_photo_submissions(text) to authenticated;
