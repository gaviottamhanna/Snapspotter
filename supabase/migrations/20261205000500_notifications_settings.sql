/*
 * Push notifications and app settings.
 *
 * - push_tokens: Expo push tokens of each phone a user is signed in on.
 * - notifications: a queue filled by triggers (new message, new inquiry, page approved...).
 *   The Edge Function `send-push` sends the queue through Expo's push service, in each
 *   person's language, and marks rows as sent. pg_cron calls it every minute.
 * - app_settings: public values the app reads (for example the approximate USD → LBP rate).
 */

create extension if not exists pg_net;

/* ------------------------------ push tokens ------------------------------ */

create table public.push_tokens (
  token text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform text check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;

-- A phone can move to another account: the token then belongs to whoever registers it last.
create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  insert into push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;
grant execute on function public.register_push_token(text, text) to authenticated;

create policy push_tokens_own_read on public.push_tokens for select using (user_id = auth.uid());
create policy push_tokens_own_delete on public.push_tokens for delete using (user_id = auth.uid());

/* ----------------------------- notification queue ----------------------------- */

create table public.notifications (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('message', 'inquiry', 'collab', 'approved', 'rejected', 'billing', 'admin')),
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts int not null default 0,
  error text
);
create index notifications_unsent_idx on public.notifications (created_at) where sent_at is null;
alter table public.notifications enable row level security;
create policy notifications_own_read on public.notifications for select using (user_id = auth.uid());

create or replace function public.notify(p_user uuid, p_kind text, p_data jsonb)
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, data) select p_user, p_kind, p_data where p_user is not null;
$$;
revoke execute on function public.notify(uuid, text, jsonb) from public, anon, authenticated;

-- New chat message → the other person in the conversation.
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c conversations;
  recipient uuid;
begin
  select * into c from conversations where id = new.conversation_id;
  recipient := case when new.sender_id = c.created_by then c.other_user else c.created_by end;
  if recipient is null or recipient = new.sender_id then return new; end if;
  perform notify(recipient, 'message', jsonb_build_object(
    'conversation_id', new.conversation_id,
    'from', coalesce((select full_name from profiles where id = new.sender_id), ''),
    'preview', left(new.text, 120),
    'url', '/messages/' || new.conversation_id));
  return new;
end $$;
create trigger messages_notify after insert on public.messages for each row execute function public.notify_message();

-- New inquiry → the owner of the page or place.
create or replace function public.notify_inquiry() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is null or new.owner_id = new.requester_id then return new; end if;
  perform notify(new.owner_id, case when tg_table_name = 'collaboration_requests' then 'collab' else 'inquiry' end,
    jsonb_build_object('request_id', new.id, 'from', new.requester_name, 'target', new.target_name, 'url', '/requests/' || new.id));
  return new;
end $$;
create trigger booking_requests_notify after insert on public.booking_requests for each row execute function public.notify_inquiry();
create trigger collaboration_requests_notify after insert on public.collaboration_requests for each row execute function public.notify_inquiry();

-- Review result → the page owner.
create or replace function public.notify_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  approved boolean;
  url text := case when tg_table_name = 'places' then '/location/mine' else '/pro/dashboard' end;
begin
  if old.status::text <> 'under_review' or new.status::text = 'under_review' then return new; end if;
  approved := new.status::text in ('published', 'live');
  perform notify(new.owner_id, case when approved then 'approved' else 'rejected' end,
    jsonb_build_object('page', tg_table_name, 'name', new.name, 'url', url));
  return new;
end $$;
create trigger photographers_notify_review after update of status on public.photographers for each row execute function public.notify_review();
create trigger studios_notify_review after update of status on public.studios for each row execute function public.notify_review();
create trigger places_notify_review after update of status on public.places for each row execute function public.notify_review();

-- A renewal failed (usually a prepaid Whish card without enough balance).
create or replace function public.notify_billing() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.billing_issue and not old.billing_issue then
    perform notify(new.owner_id, 'billing', jsonb_build_object('page_kind', new.page_kind, 'url', '/pro/subscription?kind=' || new.page_kind));
  end if;
  return new;
end $$;
create trigger subscriptions_notify_billing after update of billing_issue on public.subscriptions for each row execute function public.notify_billing();

/* ------------------------------- app settings ------------------------------- */

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy app_settings_read on public.app_settings for select using (true);
create policy app_settings_admin_write on public.app_settings for all using (public.is_admin()) with check (public.is_admin());

-- Approximate market rate, shown as "≈ … LBP" next to USD prices. Admins update it.
insert into public.app_settings (key, value) values ('usd_lbp_rate', '89500') on conflict do nothing;

/* --------------------------------- sending --------------------------------- */

-- Every minute, ask the send-push Edge Function to send the queue. The project URL and the
-- service role key come from Supabase Vault (see README → Push notifications).
select cron.schedule('send-push', '* * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
    body := '{}'::jsonb)
  where exists (select 1 from public.notifications where sent_at is null and attempts < 5)
$$);
