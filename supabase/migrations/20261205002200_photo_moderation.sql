-- Section 9 "Content moderation": every uploaded photo is checked for nudity and violence before it is public.
--  * New photos start as 'pending'. The moderate-photo Edge Function asks Google Cloud Vision (SafeSearch)
--    and sets 'ok' or 'flagged'. Only 'ok' photos are shown to other people; owners and admins see all.
--  * Flagged photos (and ones stuck pending) are in Admin → Photo checks: approve or remove.
--  * Until the owner turns checking on (app_settings photo_moderation = 'on', after adding the key:
--    SETUP_KEYS.md), new photos are 'ok' straight away, as before.

alter table public.portfolio_photos
  add column moderation text not null default 'pending' check (moderation in ('pending', 'ok', 'flagged')),
  add column moderation_labels jsonb,
  add column moderated_at timestamptz;
alter table public.place_photos
  add column moderation text not null default 'pending' check (moderation in ('pending', 'ok', 'flagged')),
  add column moderation_labels jsonb,
  add column moderated_at timestamptz;
-- Photos already there were shown before: keep them.
update public.portfolio_photos set moderation = 'ok';
update public.place_photos set moderation = 'ok';

insert into public.app_settings (key, value) values ('photo_moderation', '"off"') on conflict do nothing;

create or replace function public.photo_moderation_on()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value #>> '{}' from app_settings where key = 'photo_moderation'), 'off') = 'on';
$$;

-- Owners can't mark their own photos as checked: the column is set here, by the function, or by admins.
-- Runs as the caller (not security definer) so current_user tells users from the server.
create or replace function public.photo_moderation_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin') then
    if tg_op = 'INSERT' and new.moderation = 'pending' and not public.photo_moderation_on() then new.moderation := 'ok'; end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.moderation := case when public.photo_moderation_on() then 'pending' else 'ok' end;
    new.moderation_labels := null;
    new.moderated_at := null;
  elsif new.url is distinct from old.url then
    -- A new picture in the same row is checked again.
    new.moderation := case when public.photo_moderation_on() then 'pending' else 'ok' end;
    new.moderation_labels := null;
    new.moderated_at := null;
  else
    new.moderation := old.moderation;
    new.moderation_labels := old.moderation_labels;
    new.moderated_at := old.moderated_at;
  end if;
  return new;
end $$;
create trigger portfolio_photos_moderation before insert or update on public.portfolio_photos
  for each row execute function public.photo_moderation_guard();
create trigger place_photos_moderation before insert or update on public.place_photos
  for each row execute function public.photo_moderation_guard();

-- Ask the Edge Function to check a pending photo (project URL and service key from Vault, as for push).
create or replace function public.request_photo_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.moderation = 'pending' and (tg_op = 'INSERT' or new.url is distinct from old.url) then
    begin
      perform net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/moderate-photo',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
        body := jsonb_build_object('table', tg_table_name, 'id', new.id, 'url', new.url));
    exception when others then
      -- No Vault / pg_net (local tests): the photo stays pending and shows in the admin queue.
      null;
    end;
  end if;
  return null;
end $$;
create trigger portfolio_photos_check after insert or update of url on public.portfolio_photos
  for each row execute function public.request_photo_check();
create trigger place_photos_check after insert or update of url on public.place_photos
  for each row execute function public.request_photo_check();

-- Only checked photos are public.
drop policy portfolio_select on public.portfolio_photos;
create policy portfolio_select on public.portfolio_photos for select using (
  owner_id = auth.uid() or public.is_admin()
  or (published and not hidden and moderation = 'ok' and public.page_status(page_kind, page_id) = 'published'
      and exists (select 1 from photographers ph where ph.id = page_id and not ph.hidden and public.is_active_user(ph.owner_id)
                  union all select 1 from studios s where s.id = page_id and not s.hidden and public.is_active_user(s.owner_id))));
drop policy place_photos_select on public.place_photos;
create policy place_photos_select on public.place_photos for select using (
  (not hidden and moderation = 'ok' and exists (select 1 from public.places_public pp where pp.id = place_id))
  or public.page_owner('place', place_id) = auth.uid() or public.is_admin()
);

/* ------------------------------ admin queue ------------------------------ */

create or replace function public.admin_photo_queue()
returns table (photo_table text, photo_id uuid, url text, thumb_url text, page_kind text, page_id text, page_name text,
               moderation text, labels jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select 'portfolio_photos', p.id, p.url, p.thumb_url, p.page_kind::text, p.page_id,
           coalesce((select name from photographers where id = p.page_id), (select name from studios where id = p.page_id)),
           p.moderation, p.moderation_labels, p.created_at
    from portfolio_photos p
    where p.moderation = 'flagged' or (p.moderation = 'pending' and p.created_at < now() - interval '10 minutes')
    union all
    select 'place_photos', p.id, p.url, p.thumb_url, 'place', p.place_id, (select name from places where id = p.place_id),
           p.moderation, p.moderation_labels, p.created_at
    from place_photos p
    where p.moderation = 'flagged' or (p.moderation = 'pending' and p.created_at < now() - interval '10 minutes')
    order by 10 desc
    limit 200;
end $$;
grant execute on function public.admin_photo_queue() to authenticated;

-- Approve (show it) or remove (delete the row; the app deletes the file too).
create or replace function public.admin_decide_photo(p_table text, p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare path text;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_table = 'portfolio_photos' then
    if p_approve then update portfolio_photos set moderation = 'ok', moderated_at = now() where id = p_id;
    else delete from portfolio_photos where id = p_id returning storage_path into path; end if;
  elsif p_table = 'place_photos' then
    if p_approve then update place_photos set moderation = 'ok', moderated_at = now() where id = p_id;
    else delete from place_photos where id = p_id returning storage_path into path; end if;
  else
    raise exception 'BAD_TABLE';
  end if;
  return path;
end $$;
grant execute on function public.admin_decide_photo(text, uuid, boolean) to authenticated;

-- Admins remove the files of photos they take down (portfolio and place photos only).
create policy "admins delete public images" on storage.objects for delete to authenticated
  using (bucket_id in ('portfolio', 'places') and public.is_admin());
