-- Section 12: rate limits against spam.
--
-- Each limited table gets a trigger: "at most N new rows per user in this time window".
-- Going over raises RATE_LIMIT (the app shows "You're doing that too often, try again later").
-- Admins and the server (service role, scripts, edge functions) are not limited.
--
-- Sign-up and sign-in codes are limited by Supabase Auth itself (see supabase/config.toml
-- [auth.rate_limit] and the same values in Dashboard → Authentication → Rate Limits).
-- WhatsApp / Instagram reveals already have a daily limit (40) in reveal_contact().

create or replace function public.rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  user_col text := tg_argv[0];
  max_rows int := tg_argv[1]::int;
  win interval := tg_argv[2]::interval;
  who uuid;
  recent int;
begin
  if public.admin_or_server() then return new; end if;
  execute format('select ($1).%I', user_col) into who using new;
  if who is null then return new; end if;
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2',
                 tg_table_schema, tg_table_name, user_col)
    into recent using who, win;
  if recent >= max_rows then
    raise exception 'RATE_LIMIT' using errcode = 'P0001',
      detail = format('%s: at most %s per %s', tg_table_name, max_rows, win);
  end if;
  return new;
end $$;

-- Indexes so the counts stay fast.
create index if not exists messages_sender_time_idx on public.messages (sender_id, created_at);
create index if not exists conversations_creator_time_idx on public.conversations (created_by, created_at);
create index if not exists requests_requester_time_idx on public.booking_requests (requester_id, created_at);
create index if not exists reports_reporter_time_idx on public.reports (reporter_id, created_at);
create index if not exists reviews_author_time_idx on public.reviews (author_id, created_at);
create index if not exists places_owner_time_idx on public.places (owner_id, created_at);

-- Messages: a fast burst is fine, a flood is not.
create trigger t_rate_messages_minute before insert on public.messages
  for each row execute function public.rate_limit('sender_id', '20', '1 minute');
create trigger t_rate_messages_day before insert on public.messages
  for each row execute function public.rate_limit('sender_id', '500', '1 day');

-- New conversations and inquiries: contacting many different pages is how spam starts.
create trigger t_rate_conversations_day before insert on public.conversations
  for each row execute function public.rate_limit('created_by', '30', '1 day');
create trigger t_rate_requests_hour before insert on public.booking_requests
  for each row execute function public.rate_limit('requester_id', '10', '1 hour');
create trigger t_rate_requests_day before insert on public.booking_requests
  for each row execute function public.rate_limit('requester_id', '30', '1 day');

-- Reports and reviews.
create trigger t_rate_reports_day before insert on public.reports
  for each row execute function public.rate_limit('reporter_id', '10', '1 day');
create trigger t_rate_reviews_day before insert on public.reviews
  for each row execute function public.rate_limit('author_id', '5', '1 day');

-- Place listings.
create trigger t_rate_places_day before insert on public.places
  for each row execute function public.rate_limit('owner_id', '10', '1 day');
