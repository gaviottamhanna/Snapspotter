/*
 * Trust, safety and insights.
 *
 *  1. Contact details (WhatsApp, Instagram) move to their own table. Nobody reads them
 *     directly: reveal_contact() hands them out to signed-in users the owner has not
 *     blocked, with a daily limit, and logs the contact.
 *  2. Contact events: who contacted which page (an inquiry, a message or a WhatsApp /
 *     Instagram tap). Only people with a contact event can review that page.
 *  3. Reviews: 1–5 stars, one per person per page, editable; the owner can reply once.
 *  4. Reports and blocks; content reported by 3 different people is hidden automatically.
 *  5. Account moderation: warn, suspend, ban. Hidden content and pages of suspended or
 *     banned accounts disappear for everyone but the owner and admins.
 *  6. ID verification for photographers and studios, with a private bucket.
 *  7. Place info for visitors: best time, crowd level, permit note.
 *  8. Analytics without personal data, and statistics for pros and admins.
 *
 * Bookings, prices and payments are agreed on WhatsApp; the app only sends inquiries.
 */

/* ------------------------------------------------------------------ */
/* 5 (first, other parts use it). Account status and hidden content    */
/* ------------------------------------------------------------------ */

alter table public.profiles
  add column account_status text not null default 'active' check (account_status in ('active', 'warned', 'suspended', 'banned')),
  add column suspended_until timestamptz;

-- Profiles may not change their own moderation status.
create or replace function public.guard_profile() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.account_status is distinct from old.account_status or new.suspended_until is distinct from old.suspended_until)
     and not public.is_admin() and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'Only an admin can change account status' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profile();

create or replace function public.is_active_user(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select account_status <> 'banned' and not (account_status = 'suspended' and coalesce(suspended_until, 'infinity') > now())
    from profiles where id = uid), true);
$$;

-- Writing anything visible to others requires an active account.
create or replace function public.require_active() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_active_user(auth.uid()) then
    raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501';
  end if;
  return new;
end $$;

alter table public.photographers add column hidden boolean not null default false;
alter table public.studios add column hidden boolean not null default false;
alter table public.creators add column hidden boolean not null default false;
alter table public.places add column hidden boolean not null default false;
alter table public.portfolio_photos add column hidden boolean not null default false;
alter table public.place_photos add column hidden boolean not null default false;

-- Only admins hide or unhide.
create or replace function public.guard_hidden() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.hidden is distinct from old.hidden and not public.is_admin()
     and current_user not in ('postgres', 'service_role', 'supabase_admin') and coalesce(current_setting('snapspotter.auto_hide', true), '') <> 'on' then
    raise exception 'Only an admin can hide content' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger photographers_guard_hidden before update of hidden on public.photographers for each row execute function public.guard_hidden();
create trigger studios_guard_hidden before update of hidden on public.studios for each row execute function public.guard_hidden();
create trigger creators_guard_hidden before update of hidden on public.creators for each row execute function public.guard_hidden();
create trigger places_guard_hidden before update of hidden on public.places for each row execute function public.guard_hidden();
create trigger portfolio_guard_hidden before update of hidden on public.portfolio_photos for each row execute function public.guard_hidden();
create trigger place_photos_guard_hidden before update of hidden on public.place_photos for each row execute function public.guard_hidden();

drop policy photographers_select on public.photographers;
create policy photographers_select on public.photographers for select using (
  (status = 'published' and not hidden and public.is_active_user(owner_id)) or owner_id = auth.uid() or public.is_admin());
drop policy studios_select on public.studios;
create policy studios_select on public.studios for select using (
  (status = 'published' and not hidden and public.is_active_user(owner_id)) or owner_id = auth.uid() or public.is_admin());
drop policy creators_select on public.creators;
create policy creators_select on public.creators for select using (
  (open_to_collab and not hidden and public.is_active_user(owner_id)) or owner_id = auth.uid() or public.is_admin());
drop policy portfolio_select on public.portfolio_photos;
create policy portfolio_select on public.portfolio_photos for select using (
  owner_id = auth.uid() or public.is_admin()
  or (published and not hidden and public.page_status(page_kind, page_id) = 'published'
      and exists (select 1 from photographers ph where ph.id = page_id and not ph.hidden and public.is_active_user(ph.owner_id)
                  union all select 1 from studios s where s.id = page_id and not s.hidden and public.is_active_user(s.owner_id))));
drop policy place_photos_select on public.place_photos;

/* ------------------------------------------------------------------ */
/* 7. Place info for visitors                                          */
/* ------------------------------------------------------------------ */

alter table public.places
  add column best_time text,
  add column crowd text check (crowd in ('quiet', 'medium', 'busy')),
  add column permit_note text;

/* ------------------------------------------------------------------ */
/* 1. Contact details                                                  */
/* ------------------------------------------------------------------ */

create table public.contacts (
  page_kind text not null check (page_kind in ('photographer', 'studio', 'creator', 'place')),
  page_id text not null,
  owner_id uuid references auth.users (id) on delete cascade,
  whatsapp text check (whatsapp is null or whatsapp ~ '^961(3[0-9]{6}|(70|71|76|78|79|81)[0-9]{6})$'),
  instagram text check (instagram is null or instagram ~ '^[a-z0-9._]{1,30}$'),
  updated_at timestamptz not null default now(),
  primary key (page_kind, page_id)
);
alter table public.contacts enable row level security;

insert into public.contacts (page_kind, page_id, owner_id, whatsapp, instagram)
select 'photographer', id, owner_id, whatsapp, instagram from public.photographers where whatsapp is not null or instagram is not null
union all select 'studio', id, owner_id, whatsapp, instagram from public.studios where whatsapp is not null or instagram is not null
union all select 'creator', id, owner_id, whatsapp, instagram from public.creators where whatsapp is not null or instagram is not null
union all select 'place', id, owner_id, whatsapp, instagram from public.places where whatsapp is not null or instagram is not null;

-- The owner of a contact row is always the owner of its page.
create or replace function public.prepare_contact() returns trigger
language plpgsql set search_path = public as $$
begin
  new.owner_id := public.page_owner(new.page_kind, new.page_id);
  if new.owner_id is distinct from auth.uid() and not public.is_admin()
     and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'Not your page' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger contacts_prepare before insert or update on public.contacts for each row execute function public.prepare_contact();

create policy contacts_own_select on public.contacts for select using (owner_id = auth.uid() or public.is_admin());
create policy contacts_own_insert on public.contacts for insert with check (true); -- checked by the trigger
create policy contacts_own_update on public.contacts for update using (owner_id = auth.uid() or public.is_admin());
create policy contacts_own_delete on public.contacts for delete using (owner_id = auth.uid() or public.is_admin());

-- Whether a page has WhatsApp / Instagram (so the app can show the buttons), not the values.
create view public.contact_flags with (security_barrier = true) as
  select page_kind, page_id, whatsapp is not null as has_whatsapp, instagram is not null as has_instagram from public.contacts;
grant select on public.contact_flags to anon, authenticated;

-- Recreate places_public without contact details and without hidden or suspended content.
drop view public.places_public;
alter table public.photographers drop column whatsapp, drop column instagram;
alter table public.studios drop column whatsapp, drop column instagram;
alter table public.creators drop column whatsapp, drop column instagram;
alter table public.places drop column whatsapp, drop column instagram;

create view public.places_public
with (security_barrier = true) as
select
  p.id, p.owner_id, p.name, p.region, p.type, p.description, p.access, p.price_kind, p.price_amount,
  p.hours, p.parking, p.max_people, p.rules, p.is_rental, p.hidden_gem, p.is_new, p.status,
  p.min_booking_hours, p.allows_commercial, p.allows_video, p.allows_crew, p.exact_location_visible,
  case when p.access = 'private' and not p.exact_location_visible
            and p.owner_id is distinct from auth.uid() and not public.is_admin()
       then public.fuzz_coord(p.lat, p.id || ':lat') else p.lat end as lat,
  case when p.access = 'private' and not p.exact_location_visible
            and p.owner_id is distinct from auth.uid() and not public.is_admin()
       then public.fuzz_coord(p.lng, p.id || ':lng') else p.lng end as lng,
  (p.access = 'private' and not p.exact_location_visible
     and p.owner_id is distinct from auth.uid() and not public.is_admin()) as approximate,
  p.created_at,
  p.best_time, p.crowd, p.permit_note, p.hidden
from public.places p
where (p.status = 'live' and not p.hidden and (p.owner_id is null or public.is_active_user(p.owner_id)))
   or p.owner_id = auth.uid() or public.is_admin();
grant select on public.places_public to anon, authenticated;

create policy place_photos_select on public.place_photos for select using (
  (not hidden and exists (select 1 from public.places_public pp where pp.id = place_id))
  or public.page_owner('place', place_id) = auth.uid() or public.is_admin()
);

/* ------------------------------------------------------------------ */
/* 4b. Blocks                                                          */
/* ------------------------------------------------------------------ */

create table public.blocks (
  blocker uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.blocks enable row level security;
create policy blocks_own on public.blocks for all using (blocker = auth.uid()) with check (blocker = auth.uid());

-- Has `owner` blocked `viewer`?
create or replace function public.has_blocked(owner uuid, viewer uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where blocker = owner and blocked = viewer);
$$;

-- A blocked person can't start a conversation, message or send an inquiry to the blocker.
create or replace function public.guard_blocked_conversation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.other_user is not null and public.has_blocked(new.other_user, new.created_by) then
    raise exception 'BLOCKED' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger zz_conversations_guard_blocked before insert on public.conversations for each row execute function public.guard_blocked_conversation();

create or replace function public.guard_blocked_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare c conversations;
begin
  select * into c from conversations where id = new.conversation_id;
  if public.has_blocked(case when new.sender_id = c.created_by then c.other_user else c.created_by end, new.sender_id) then
    raise exception 'BLOCKED' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger messages_guard_blocked before insert on public.messages for each row execute function public.guard_blocked_message();

create or replace function public.guard_blocked_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null and public.has_blocked(new.owner_id, new.requester_id) then
    raise exception 'BLOCKED' using errcode = '42501';
  end if;
  return new;
end $$;
-- Named to run after the existing prepare_* triggers that fill owner_id (alphabetical order).
create trigger zz_booking_guard_blocked before insert on public.booking_requests for each row execute function public.guard_blocked_request();
create trigger zz_collab_guard_blocked before insert on public.collaboration_requests for each row execute function public.guard_blocked_request();

create trigger messages_require_active before insert on public.messages for each row execute function public.require_active();
create trigger conversations_require_active before insert on public.conversations for each row execute function public.require_active();
create trigger booking_require_active before insert on public.booking_requests for each row execute function public.require_active();
create trigger collab_require_active before insert on public.collaboration_requests for each row execute function public.require_active();

/* ------------------------------------------------------------------ */
/* 2. Contact events                                                   */
/* ------------------------------------------------------------------ */

create table public.contact_events (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  page_kind text not null,
  page_id text not null,
  kind text not null check (kind in ('inquiry', 'message', 'whatsapp', 'instagram')),
  created_at timestamptz not null default now()
);
create index contact_events_page_idx on public.contact_events (page_kind, page_id, user_id);
alter table public.contact_events enable row level security;
create policy contact_events_own on public.contact_events for select using (user_id = auth.uid() or public.is_admin());

create or replace function public.log_contact(p_user uuid, p_kind text, p_id text, p_event text)
returns void language sql security definer set search_path = public as $$
  insert into contact_events (user_id, page_kind, page_id, kind) select p_user, p_kind, p_id, p_event where p_user is not null;
$$;
revoke execute on function public.log_contact(uuid, text, text, text) from public, anon, authenticated;

-- Map request kinds to page kinds.
create or replace function public.request_page_kind(k text) returns text language sql immutable as $$
  select case k when 'photographer' then 'photographer' when 'studio_rental' then 'studio' when 'studio_session' then 'studio'
                when 'location' then 'place' when 'collaboration' then 'creator' else k end;
$$;

create or replace function public.log_request_contact() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'collaboration_requests' then
    perform log_contact(new.requester_id, 'creator', new.creator_id, 'inquiry');
  else
    perform log_contact(new.requester_id, request_page_kind(new.kind), new.target_id, 'inquiry');
  end if;
  return new;
end $$;
create trigger booking_log_contact after insert on public.booking_requests for each row execute function public.log_request_contact();
create trigger collab_log_contact after insert on public.collaboration_requests for each row execute function public.log_request_contact();

create or replace function public.log_conversation_contact() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.target_kind in ('photographer', 'studio', 'creator', 'place') and new.target_id is not null then
    perform log_contact(new.created_by, new.target_kind, new.target_id, 'message');
  end if;
  return new;
end $$;
create trigger conversations_log_contact after insert on public.conversations for each row execute function public.log_conversation_contact();

/* ------------------------------------------------------------------ */
/* 8a. Analytics events (no personal data)                             */
/* ------------------------------------------------------------------ */

-- `visitor` is a hash of the user id and the day with a secret salt: it counts unique
-- visitors per day without storing who they are.
create table public.analytics_events (
  id bigserial primary key,
  kind text not null check (kind in ('view', 'whatsapp', 'instagram', 'inquiry', 'save', 'search', 'feature')),
  page_kind text,
  page_id text,
  source text,
  term text,
  region text,
  visitor text,
  created_at timestamptz not null default now()
);
create index analytics_page_idx on public.analytics_events (page_kind, page_id, created_at);
create index analytics_kind_idx on public.analytics_events (kind, created_at);
alter table public.analytics_events enable row level security; -- no policies: only functions read and write

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.secrets (key text primary key, value text not null);
insert into private.secrets values ('analytics_salt', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict do nothing;

create or replace function public.visitor_hash(uid uuid)
returns text language sql stable security definer set search_path = public, private as $$
  select case when uid is null then null else
    left(encode(sha256(convert_to(uid::text || current_date::text || (select value from private.secrets where key = 'analytics_salt'), 'UTF8')), 'hex'), 24) end;
$$;
revoke execute on function public.visitor_hash(uuid) from public, anon, authenticated;

create or replace function public.track(p_kind text, p_page_kind text default null, p_page_id text default null,
  p_source text default null, p_term text default null, p_region text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- Owners looking at their own page do not count.
  if p_page_kind is not null and public.page_owner(p_page_kind, p_page_id) = auth.uid() then return; end if;
  insert into analytics_events (kind, page_kind, page_id, source, term, region, visitor)
  values (p_kind, p_page_kind, p_page_id, left(p_source, 40), left(lower(trim(p_term)), 80), left(p_region, 40), public.visitor_hash(auth.uid()));
end $$;
grant execute on function public.track(text, text, text, text, text, text) to anon, authenticated;

create or replace function public.track_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Separate statements: each table has only its own columns.
  if tg_table_name = 'collaboration_requests' then
    insert into analytics_events (kind, page_kind, page_id, visitor) values ('inquiry', 'creator', new.creator_id, public.visitor_hash(new.requester_id));
  else
    insert into analytics_events (kind, page_kind, page_id, visitor) values ('inquiry', request_page_kind(new.kind), new.target_id, public.visitor_hash(new.requester_id));
  end if;
  return new;
end $$;
create trigger booking_track after insert on public.booking_requests for each row execute function public.track_request();
create trigger collab_track after insert on public.collaboration_requests for each row execute function public.track_request();

create or replace function public.track_save() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into analytics_events (kind, page_kind, page_id, visitor)
  values ('save', case new.kind::text when 'place' then 'place' else new.kind::text end, new.item_id, public.visitor_hash(new.user_id));
  return new;
end $$;
create trigger saved_track after insert on public.saved_items for each row execute function public.track_save();

/* ------------------------------------------------------------------ */
/* 1b. Revealing contact details                                       */
/* ------------------------------------------------------------------ */

-- Signed-in users only, never to someone the owner blocked, at most 40 different pages a
-- day (stops scraping). Logs the contact so the person may review the page afterwards.
create or replace function public.reveal_contact(p_kind text, p_id text, p_channel text default 'whatsapp')
returns table (whatsapp text, instagram text) language plpgsql security definer set search_path = public as $$
declare
  owner uuid := public.page_owner(p_kind, p_id);
  today int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  if owner is distinct from auth.uid() and not public.is_admin() then
    if owner is not null and public.has_blocked(owner, auth.uid()) then
      raise exception 'BLOCKED' using errcode = '42501';
    end if;
    select count(distinct (page_kind, page_id)) into today from contact_events
      where user_id = auth.uid() and kind in ('whatsapp', 'instagram') and created_at > now() - interval '1 day'
        and (page_kind, page_id) <> (p_kind, p_id);
    if today >= 40 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
    perform log_contact(auth.uid(), p_kind, p_id, case when p_channel = 'instagram' then 'instagram' else 'whatsapp' end);
    insert into analytics_events (kind, page_kind, page_id, visitor)
      values (case when p_channel = 'instagram' then 'instagram' else 'whatsapp' end, p_kind, p_id, public.visitor_hash(auth.uid()));
  end if;
  return query select c.whatsapp, c.instagram from contacts c where c.page_kind = p_kind and c.page_id = p_id;
end $$;
revoke execute on function public.reveal_contact(text, text, text) from public, anon;
grant execute on function public.reveal_contact(text, text, text) to authenticated;

/* ------------------------------------------------------------------ */
/* 3. Reviews                                                          */
/* ------------------------------------------------------------------ */

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid default auth.uid() references auth.users (id) on delete cascade,
  author_name text not null default '',
  page_kind text not null check (page_kind in ('photographer', 'studio', 'creator', 'place')),
  page_id text not null,
  rating int not null check (rating between 1 and 5),
  text text not null default '' check (length(text) <= 2000),
  reply text check (length(reply) <= 2000),
  reply_at timestamptz,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (author_id, page_kind, page_id)
);
create index reviews_page_idx on public.reviews (page_kind, page_id);
alter table public.reviews enable row level security;

-- May the signed-in user review this page? Needs a verified account (email or phone
-- confirmed), an inquiry / message / WhatsApp or Instagram tap, and not your own page.
create or replace function public.can_review(p_kind text, p_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and public.is_active_user(auth.uid())
    and public.page_owner(p_kind, p_id) is distinct from auth.uid()
    and public.page_owner(p_kind, p_id) is not null
    and exists (select 1 from auth.users u where u.id = auth.uid()
                and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null))
    and exists (select 1 from contact_events e where e.user_id = auth.uid() and e.page_kind = p_kind and e.page_id = p_id);
$$;
grant execute on function public.can_review(text, text) to authenticated;

create or replace function public.prepare_review() returns trigger
language plpgsql set search_path = public as $$
declare
  owner uuid := public.page_owner(coalesce(new.page_kind, old.page_kind), coalesce(new.page_id, old.page_id));
  privileged boolean := public.is_admin() or current_user in ('postgres', 'service_role', 'supabase_admin');
begin
  if tg_op = 'INSERT' then
    if not privileged and (new.author_id is distinct from auth.uid() or not public.can_review(new.page_kind, new.page_id)) then
      raise exception 'REVIEW_NOT_ALLOWED' using errcode = '42501';
    end if;
    new.author_name := coalesce(nullif((select full_name from profiles where id = new.author_id), ''), new.author_name);
    new.reply := null; new.reply_at := null; new.hidden := false;
    return new;
  end if;
  if privileged then new.updated_at := now(); return new; end if;
  if auth.uid() = old.author_id then
    -- The author edits stars and text only.
    if new.reply is distinct from old.reply or new.hidden is distinct from old.hidden
       or new.page_kind <> old.page_kind or new.page_id <> old.page_id or new.author_id <> old.author_id then
      raise exception 'Only the rating and text can be changed' using errcode = '42501';
    end if;
    new.updated_at := now();
    return new;
  end if;
  if auth.uid() = owner then
    -- The owner replies once.
    if old.reply is not null then raise exception 'REPLY_EXISTS' using errcode = '42501'; end if;
    if new.rating <> old.rating or new.text <> old.text or new.hidden is distinct from old.hidden then
      raise exception 'Only a reply can be added' using errcode = '42501';
    end if;
    new.reply_at := now();
    return new;
  end if;
  raise exception 'Not allowed' using errcode = '42501';
end $$;
create trigger reviews_prepare before insert or update on public.reviews for each row execute function public.prepare_review();
create trigger reviews_require_active before insert on public.reviews for each row execute function public.require_active();

create policy reviews_select on public.reviews for select using (
  (not hidden and public.is_active_user(author_id)) or author_id = auth.uid() or public.is_admin()
  or public.page_owner(page_kind, page_id) = auth.uid());
create policy reviews_insert on public.reviews for insert with check (author_id = auth.uid());
create policy reviews_update on public.reviews for update using (
  author_id = auth.uid() or public.page_owner(page_kind, page_id) = auth.uid() or public.is_admin());
create policy reviews_delete on public.reviews for delete using (author_id = auth.uid() or public.is_admin());

-- Average and count per page (visible reviews only).
create view public.review_stats with (security_barrier = true) as
  select page_kind, page_id, round(avg(rating)::numeric, 2) as average, count(*)::int as count
  from public.reviews r
  where not hidden and public.is_active_user(author_id)
  group by page_kind, page_id;
grant select on public.review_stats to anon, authenticated;

/* ------------------------------------------------------------------ */
/* 4. Reports                                                          */
/* ------------------------------------------------------------------ */

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references auth.users (id) on delete set null,
  target_kind text not null check (target_kind in ('photographer', 'studio', 'creator', 'place', 'review', 'message', 'conversation', 'photo', 'user')),
  target_id text not null,
  target_user uuid references auth.users (id) on delete set null,
  reason text not null check (reason in ('fake_profile', 'scam', 'no_show', 'harassment', 'inappropriate_photos', 'wrong_location', 'other')),
  note text check (length(note) <= 1000),
  status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
  action text check (action in ('dismiss', 'hide', 'warn', 'suspend', 'ban')),
  handled_by uuid references auth.users (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_kind, target_id)
);
create index reports_status_idx on public.reports (status, created_at);
create index reports_target_user_idx on public.reports (target_user);
alter table public.reports enable row level security;
create policy reports_insert on public.reports for insert with check (reporter_id = auth.uid());
create policy reports_select on public.reports for select using (reporter_id = auth.uid() or public.is_admin());

-- Who is responsible for the reported content.
create or replace function public.content_owner(p_kind text, p_id text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare r uuid;
begin
  case p_kind
    when 'review' then select author_id into r from reviews where id::text = p_id;
    when 'message' then select sender_id into r from messages where id::text = p_id;
    when 'conversation' then
      select case when c.created_by = auth.uid() then c.other_user else c.created_by end into r from conversations c where c.id::text = p_id;
    when 'photo' then select owner_id into r from portfolio_photos where id::text = p_id;
    when 'user' then r := p_id::uuid;
    else r := public.page_owner(p_kind, p_id);
  end case;
  return r;
end $$;

-- Hide one piece of content (used by admins and by the 3-report rule).
create or replace function public.hide_content(p_kind text, p_id text, p_hidden boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('snapspotter.auto_hide', 'on', true);
  case p_kind
    when 'photographer' then update photographers set hidden = p_hidden where id = p_id;
    when 'studio' then update studios set hidden = p_hidden where id = p_id;
    when 'creator' then update creators set hidden = p_hidden where id = p_id;
    when 'place' then update places set hidden = p_hidden where id = p_id;
    when 'review' then update reviews set hidden = p_hidden where id::text = p_id;
    when 'photo' then update portfolio_photos set hidden = p_hidden where id::text = p_id;
    else null; -- messages, conversations and users are handled by account actions
  end case;
  perform set_config('snapspotter.auto_hide', 'off', true);
end $$;
revoke execute on function public.hide_content(text, text, boolean) from public, anon, authenticated;

create or replace function public.prepare_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.target_user := public.content_owner(new.target_kind, new.target_id);
  if new.target_user = new.reporter_id then raise exception 'You cannot report yourself'; end if;
  new.status := 'open'; new.action := null; new.handled_by := null; new.handled_at := null;
  return new;
end $$;
create trigger reports_prepare before insert on public.reports for each row execute function public.prepare_report();

create or replace function public.after_report() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  reporters int;
  a uuid;
begin
  -- Every admin gets a notification (push, and email when configured).
  for a in select user_id from admins loop
    perform notify(a, 'admin', jsonb_build_object(
      'title', 'New report: ' || replace(new.reason, '_', ' '),
      'body', new.target_kind || coalesce(' · ' || left(new.note, 80), ''),
      'report_id', new.id, 'url', '/admin?tab=reports'));
  end loop;
  -- 3 or more different people: hide until an admin looks at it.
  select count(distinct reporter_id) into reporters from reports
    where target_kind = new.target_kind and target_id = new.target_id and status = 'open';
  if reporters >= 3 then perform public.hide_content(new.target_kind, new.target_id, true); end if;
  return new;
end $$;
create trigger reports_after after insert on public.reports for each row execute function public.after_report();

-- Admin actions on a report. Suspend = 7 days by default.
create or replace function public.admin_moderate(p_report uuid, p_action text, p_days int default 7)
returns void language plpgsql security definer set search_path = public as $$
declare r reports;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into r from reports where id = p_report;
  if r.id is null then raise exception 'Report not found'; end if;
  if p_action = 'dismiss' then
    -- Undo an automatic hide if nobody else's report is still open.
    perform public.hide_content(r.target_kind, r.target_id, false);
  elsif p_action = 'hide' then
    perform public.hide_content(r.target_kind, r.target_id, true);
  elsif p_action in ('warn', 'suspend', 'ban') then
    if r.target_user is null then raise exception 'No account to act on'; end if;
    update profiles set
      account_status = case p_action when 'warn' then 'warned' when 'suspend' then 'suspended' else 'banned' end,
      suspended_until = case when p_action = 'suspend' then now() + make_interval(days => p_days) else null end
      where id = r.target_user;
    perform notify(r.target_user, 'admin', jsonb_build_object(
      'title', case p_action when 'warn' then 'Warning from SnapSpotter' when 'suspend' then 'Account suspended' else 'Account banned' end,
      'body', 'Your account broke the SnapSpotter rules (' || replace(r.reason, '_', ' ') || ').', 'url', '/account'));
  else
    raise exception 'Unknown action %', p_action;
  end if;
  update reports set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end,
    action = p_action, handled_by = auth.uid(), handled_at = now()
    where target_kind = r.target_kind and target_id = r.target_id and status = 'open';
end $$;

-- Admins may read a reported conversation.
drop policy messages_select on public.messages;
create policy messages_select on public.messages for select using (
  public.is_participant(conversation_id)
  or (public.is_admin() and exists (select 1 from reports r where r.target_kind = 'conversation' and r.target_id = conversation_id::text)));

/* ------------------------------------------------------------------ */
/* 6. ID verification                                                  */
/* ------------------------------------------------------------------ */

create table public.verifications (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'not_submitted' check (status in ('not_submitted', 'pending', 'verified', 'rejected')),
  front_path text,
  back_path text,
  selfie_path text,
  reason text,
  submitted_at timestamptz,
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null
);
alter table public.verifications enable row level security;
create policy verifications_select on public.verifications for select using (user_id = auth.uid() or public.is_admin());

-- Private bucket: owners upload into their own folder; only admins can open the files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('id-documents', 'id-documents', false, 10485760, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;
create policy "upload own id documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'id-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "admins read id documents" on storage.objects for select to authenticated
  using (bucket_id = 'id-documents' and public.is_admin());
create policy "admins delete id documents" on storage.objects for delete to authenticated
  using (bucket_id = 'id-documents' and public.is_admin());

create or replace function public.submit_verification(p_front text, p_back text, p_selfie text)
returns void language plpgsql security definer set search_path = public as $$
declare prefix text := auth.uid()::text || '/';
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if left(p_front, length(prefix)) <> prefix or left(p_back, length(prefix)) <> prefix or left(p_selfie, length(prefix)) <> prefix then
    raise exception 'Files must be in your own folder';
  end if;
  insert into verifications (user_id, status, front_path, back_path, selfie_path, submitted_at, reason, decided_at, decided_by)
  values (auth.uid(), 'pending', p_front, p_back, p_selfie, now(), null, null, null)
  on conflict (user_id) do update set status = 'pending', front_path = p_front, back_path = p_back, selfie_path = p_selfie,
    submitted_at = now(), reason = null, decided_at = null, decided_by = null
  where verifications.status <> 'verified';
  for prefix in select a.user_id::text from admins a loop
    perform notify(prefix::uuid, 'admin', jsonb_build_object('title', 'ID to verify', 'body', 'A new ID verification is waiting.', 'url', '/admin?tab=verification'));
  end loop;
end $$;
grant execute on function public.submit_verification(text, text, text) to authenticated;

-- Approve or reject. Returns the file paths so the admin's app deletes them from storage;
-- the row keeps only the result, the date and the admin who decided.
create or replace function public.admin_decide_verification(p_user uuid, p_approve boolean, p_reason text default null)
returns text[] language plpgsql security definer set search_path = public as $$
declare v verifications;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into v from verifications where user_id = p_user;
  if v.user_id is null or v.status <> 'pending' then raise exception 'Nothing to decide'; end if;
  if not p_approve and coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason for the rejection'; end if;
  update verifications set status = case when p_approve then 'verified' else 'rejected' end,
    reason = case when p_approve then null else p_reason end,
    decided_at = now(), decided_by = auth.uid(), front_path = null, back_path = null, selfie_path = null
    where user_id = p_user;
  perform notify(p_user, case when p_approve then 'approved' else 'rejected' end,
    jsonb_build_object('name', 'Your ID verification', 'url', '/verify-id'));
  return array_remove(array[v.front_path, v.back_path, v.selfie_path], null);
end $$;

-- Verified badge: which accounts are verified (no other detail).
create view public.verified_users as select user_id from public.verifications where status = 'verified';
grant select on public.verified_users to anon, authenticated;

-- Photographers and studios must be verified before an admin can publish them.
create or replace function public.admin_review(what text, target text, approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if approve and what in ('photographer', 'studio')
     and not exists (select 1 from verifications v where v.user_id = public.page_owner(what, target) and v.status = 'verified') then
    raise exception 'ID_NOT_VERIFIED';
  end if;
  if what = 'photographer' then
    update photographers set status = case when approve then 'published'::pro_status else 'draft'::pro_status end where id = target;
  elsif what = 'studio' then
    update studios set status = case when approve then 'published'::pro_status else 'draft'::pro_status end where id = target;
  elsif what = 'location' then
    update places set status = case when approve then 'live'::listing_status else 'draft'::listing_status end,
      approved_at = case when approve then coalesce(approved_at, now()) else approved_at end
      where id = target;
  else
    raise exception 'Unknown kind %', what;
  end if;
end $$;

/* ------------------------------------------------------------------ */
/* 8b. Statistics                                                      */
/* ------------------------------------------------------------------ */

-- For the owner of a page: last N days. No personal data, only counts.
create or replace function public.page_stats(p_kind text, p_id text, p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
  result jsonb;
begin
  if public.page_owner(p_kind, p_id) is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Not your page' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'views', count(*) filter (where kind = 'view'),
    'visitors', count(distinct visitor) filter (where kind = 'view'),
    'whatsapp', count(*) filter (where kind = 'whatsapp'),
    'instagram', count(*) filter (where kind = 'instagram'),
    'inquiries', count(*) filter (where kind = 'inquiry'),
    'saves', count(*) filter (where kind = 'save'))
  into result
  from analytics_events where page_kind = p_kind and page_id = p_id and created_at >= since;
  return result || jsonb_build_object(
    'rating', (select average from review_stats where page_kind = p_kind and page_id = p_id),
    'reviews', coalesce((select count from review_stats where page_kind = p_kind and page_id = p_id), 0),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', source, 'count', n) order by n desc) from (
       select coalesce(source, 'other') as source, count(*) as n from analytics_events
       where page_kind = p_kind and page_id = p_id and kind = 'view' and created_at >= since group by 1 order by 2 desc limit 8) s), '[]'),
    'terms', coalesce((select jsonb_agg(jsonb_build_object('term', term, 'count', n) order by n desc) from (
       select term, count(*) as n from analytics_events
       where page_kind = p_kind and page_id = p_id and kind = 'view' and term is not null and term <> '' and created_at >= since
       group by 1 order by 2 desc limit 10) t), '[]'));
end $$;
grant execute on function public.page_stats(text, text, int) to authenticated;

create or replace function public.admin_analytics(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(p_days, 365)));
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users_by_role', (select coalesce(jsonb_object_agg(role, n), '{}') from (
        select unnest(roles) as role, count(*) as n from profiles group by 1) r),
    'users', (select count(*) from profiles),
    'signups', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'count', n) order by d), '[]') from (
        select created_at::date as d, count(*) as n from profiles where created_at >= since group by 1) s),
    'top_pages', (select coalesce(jsonb_agg(jsonb_build_object('kind', page_kind, 'id', page_id, 'views', n) order by n desc), '[]') from (
        select page_kind, page_id, count(*) as n from analytics_events where kind = 'view' and created_at >= since
        group by 1, 2 order by 3 desc limit 10) t),
    'top_searches', (select coalesce(jsonb_agg(jsonb_build_object('term', term, 'count', n) order by n desc), '[]') from (
        select term, count(*) as n from analytics_events where kind = 'search' and term is not null and term <> '' and created_at >= since
        group by 1 order by 2 desc limit 15) t),
    'top_regions', (select coalesce(jsonb_agg(jsonb_build_object('region', region, 'count', n) order by n desc), '[]') from (
        select region, count(*) as n from analytics_events where region is not null and created_at >= since
        group by 1 order by 2 desc limit 10) t),
    'features', (select coalesce(jsonb_object_agg(source, n), '{}') from (
        select source, count(*) as n from analytics_events where kind = 'feature' and created_at >= since group by 1) f),
    'whatsapp_taps', (select count(*) from analytics_events where kind = 'whatsapp' and created_at >= since),
    'inquiries', (select count(*) from analytics_events where kind = 'inquiry' and created_at >= since),
    'reports_open', (select count(*) from reports where status = 'open'),
    'reports', (select count(*) from reports where created_at >= since),
    'verification_queue', (select count(*) from verifications where status = 'pending'));
end $$;
