-- Storage buckets, realtime and the daily expiry job.

-- Public-read buckets. Files are written under "<user id>/..." and only that user can write there.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('portfolio', 'portfolio', true, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('places', 'places', true, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "read public images" on storage.objects for select
  using (bucket_id in ('portfolio', 'places'));

create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id in ('portfolio', 'places') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "update own files" on storage.objects for update to authenticated
  using (bucket_id in ('portfolio', 'places') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "delete own files" on storage.objects for delete to authenticated
  using (bucket_id in ('portfolio', 'places') and (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime: new messages and request updates reach the other person immediately.
-- Realtime respects RLS, so people only receive rows they are allowed to read.
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.booking_requests;
alter publication supabase_realtime add table public.collaboration_requests;

-- Daily at 00:15 UTC (02:15–03:15 in Beirut): end trials and lapsed subscriptions.
create extension if not exists pg_cron;
select cron.schedule('expire-subscriptions', '15 0 * * *', $$select public.expire_subscriptions()$$);
