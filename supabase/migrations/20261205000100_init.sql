-- SnapSpotter: initial schema.
-- Tables, Row Level Security, server-side business rules, storage buckets and realtime.
--
-- Business rules enforced here (not only in the app):
--   * Basic plan: at most 5 published portfolio photos per page (60 on trial / paid).
--   * One 2-month free trial per page, only after the page is published.
--   * When a trial or subscription ends unpaid, the first 5 published photos stay
--     published and the rest go back to draft (enforce_basic).
--   * Private locations expose only an approximate (~1 km) position to other users.
--   * Only admins can publish pages, approve listings and choose Hidden Gems.

create extension if not exists pgcrypto;

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

create type public.pro_status as enum ('draft', 'under_review', 'published');
create type public.listing_status as enum ('draft', 'under_review', 'live', 'paused');
create type public.page_kind as enum ('photographer', 'studio');
create type public.plan as enum ('basic', 'trial', 'paid');
create type public.request_status as enum ('pending', 'offer_received', 'confirmed', 'declined', 'cancelled', 'completed');
create type public.saved_kind as enum ('place', 'photographer', 'studio', 'creator');

/* ------------------------------------------------------------------ */
/* Users, roles and admins                                             */
/* ------------------------------------------------------------------ */

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  country_code text not null default '+961',
  phone text not null default '',
  roles text[] not null default '{}'
    check (roles <@ array['explorer', 'photographer', 'studio', 'creator', 'location_owner']::text[]),
  language text not null default 'en' check (language in ('en', 'ar')),
  created_at timestamptz not null default now()
);

-- Server-side admin role (replaces the old ADMIN_EMAILS list in the app).
-- Add an admin with: insert into public.admins (user_id) select id from auth.users where email = '...';
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = uid);
$$;

-- Create a profile row when someone signs up. Name and phone come from the sign-up metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, country_code, phone)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'country_code', '+961'),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

/* ------------------------------------------------------------------ */
/* Places and location listings                                        */
/* One table: catalog places have no owner; listings by location        */
/* owners have owner_id set.                                           */
/* ------------------------------------------------------------------ */

create table public.places (
  id text primary key default gen_random_uuid()::text,
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null,
  region text not null,
  type text not null,
  description text not null default '',
  access text not null default 'public' check (access in ('public', 'private', 'permission')),
  price_kind text not null default 'free' check (price_kind in ('free', 'hourly', 'daily', 'ask')),
  price_amount numeric check (price_amount is null or price_amount >= 0),
  hours text,
  parking boolean,
  max_people int,
  rules text,
  lat double precision not null,
  lng double precision not null,
  exact_location_visible boolean not null default true,
  is_rental boolean not null default false,
  hidden_gem boolean not null default false,
  is_new boolean not null default false,
  status public.listing_status not null default 'draft',
  approved_at timestamptz,
  min_booking_hours int,
  allows_commercial boolean,
  allows_video boolean,
  allows_crew boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index places_owner_idx on public.places (owner_id);
create index places_status_idx on public.places (status);

-- Photos of a place. Owner uploads come first (sort by is_owner_upload desc, position).
create table public.place_photos (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.places (id) on delete cascade,
  url text not null,
  thumb_url text,
  storage_path text,
  author text,
  license text,
  source_url text,
  uploaded_by uuid references auth.users (id) on delete set null,
  is_owner_upload boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index place_photos_place_idx on public.place_photos (place_id, is_owner_upload desc, position);

/* ------------------------------------------------------------------ */
/* Professional pages                                                  */
/* ------------------------------------------------------------------ */

create table public.photographers (
  id text primary key default gen_random_uuid()::text,
  owner_id uuid unique references auth.users (id) on delete cascade,
  name text not null,
  avatar_url text,
  bio text not null default '',
  regions text[] not null default '{}',
  specialties text[] not null default '{}',
  starting_price numeric,
  packages jsonb not null default '[]',
  studio_id text,
  lat double precision,
  lng double precision,
  status public.pro_status not null default 'draft',
  cover_photo_id uuid,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.studios (
  id text primary key default gen_random_uuid()::text,
  owner_id uuid unique references auth.users (id) on delete cascade,
  name text not null,
  address text not null default '',
  region text,
  equipment text[] not null default '{}',
  backdrops text[] not null default '{}',
  hours text not null default '',
  offers_rental boolean not null default true,
  offers_sessions boolean not null default false,
  rental_price_per_hour numeric,
  session_price numeric,
  photographer_id text,
  lat double precision,
  lng double precision,
  status public.pro_status not null default 'draft',
  cover_photo_id uuid,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.creators (
  id text primary key default gen_random_uuid()::text,
  owner_id uuid unique references auth.users (id) on delete cascade,
  name text not null,
  avatar_url text,
  region text,
  content_types text[] not null default '{}',
  instagram text,
  tiktok text,
  bio text not null default '',
  samples text[] not null default '{}',
  open_to_collab boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portfolio_photos (
  id uuid primary key default gen_random_uuid(),
  page_kind public.page_kind not null,
  page_id text not null,
  owner_id uuid references auth.users (id) on delete cascade,
  url text not null,
  thumb_url text,
  storage_path text,
  published boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index portfolio_page_idx on public.portfolio_photos (page_kind, page_id, position);

-- One row per page. Written only by the server (trial RPC, RevenueCat webhook, cron).
create table public.subscriptions (
  page_kind public.page_kind not null,
  page_id text not null,
  owner_id uuid references auth.users (id) on delete cascade,
  plan public.plan not null default 'basic',
  trial_used boolean not null default false,
  trial_start timestamptz,
  trial_end timestamptz,
  current_period_end timestamptz,
  billing_issue boolean not null default false,
  store text,
  updated_at timestamptz not null default now(),
  primary key (page_kind, page_id)
);

/* ------------------------------------------------------------------ */
/* Requests, conversations, messages, saved items                      */
/* ------------------------------------------------------------------ */

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The owner of the page the conversation is about (null for sample pages with no owner).
  other_user uuid references auth.users (id) on delete cascade,
  target_kind text,
  target_id text,
  context text not null default '',
  is_collaboration boolean not null default false,
  creator_name text not null default '',
  creator_avatar text not null default '',
  target_name text not null default '',
  target_avatar text not null default '',
  created_at timestamptz not null default now()
);
create index conversations_users_idx on public.conversations (created_by, other_user);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (length(text) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_conv_idx on public.messages (conversation_id, created_at);

create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('photographer', 'studio_rental', 'studio_session', 'location')),
  target_id text not null,
  target_name text not null default '',
  target_image text not null default '',
  requester_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  requester_name text not null default '',
  owner_id uuid references auth.users (id) on delete cascade,
  service_type text not null default '',
  date text not null default '',
  time text not null default '',
  duration_hours numeric not null default 1,
  people int not null default 1,
  shoot_location text,
  budget text,
  notes text,
  status public.request_status not null default 'pending',
  offer jsonb,
  conversation_id uuid references public.conversations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index booking_requester_idx on public.booking_requests (requester_id);
create index booking_owner_idx on public.booking_requests (owner_id);

create table public.collaboration_requests (
  id uuid primary key default gen_random_uuid(),
  creator_id text not null references public.creators (id) on delete cascade,
  target_name text not null default '',
  target_image text not null default '',
  requester_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  requester_name text not null default '',
  owner_id uuid references auth.users (id) on delete cascade,
  title text not null default '',
  compensation text check (compensation in ('paid', 'barter')),
  budget text,
  date text,
  notes text,
  status public.request_status not null default 'pending',
  conversation_id uuid references public.conversations (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.saved_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind public.saved_kind not null,
  item_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

create trigger t_places_touch before update on public.places for each row execute function public.touch_updated_at();
create trigger t_photographers_touch before update on public.photographers for each row execute function public.touch_updated_at();
create trigger t_studios_touch before update on public.studios for each row execute function public.touch_updated_at();
create trigger t_creators_touch before update on public.creators for each row execute function public.touch_updated_at();
create trigger t_booking_touch before update on public.booking_requests for each row execute function public.touch_updated_at();
create trigger t_collab_touch before update on public.collaboration_requests for each row execute function public.touch_updated_at();

-- Owner of any page, by kind and id.
create or replace function public.page_owner(kind text, page_id text)
returns uuid language sql stable security definer set search_path = public as $$
  select case kind
    when 'photographer' then (select owner_id from photographers where id = page_id)
    when 'studio' then (select owner_id from studios where id = page_id)
    when 'studio_rental' then (select owner_id from studios where id = page_id)
    when 'studio_session' then (select owner_id from studios where id = page_id)
    when 'creator' then (select owner_id from creators where id = page_id)
    when 'collaboration' then (select owner_id from creators where id = page_id)
    when 'place' then (select owner_id from places where id = page_id)
    when 'location' then (select owner_id from places where id = page_id)
  end;
$$;

create or replace function public.page_status(kind public.page_kind, pid text)
returns public.pro_status language sql stable security definer set search_path = public as $$
  select case kind
    when 'photographer' then (select status from photographers where id = pid)
    when 'studio' then (select status from studios where id = pid)
  end;
$$;

/* ------------------------------------------------------------------ */
/* Rule: who may change a page's status                                */
/* ------------------------------------------------------------------ */

-- Owners may only move a page between draft and under_review. Publishing is an admin action.
create or replace function public.guard_pro_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.uid() is null then return new; end if; -- admin or service role
  if tg_op = 'INSERT' then
    if new.status = 'published' then raise exception 'Only an admin can publish a page' using errcode = '42501'; end if;
    new.views := 0;
  elsif new.status is distinct from old.status then
    if new.status = 'published' then raise exception 'Only an admin can publish a page' using errcode = '42501'; end if;
  end if;
  if tg_op = 'UPDATE' then new.views := old.views; new.owner_id := old.owner_id; end if;
  return new;
end $$;

create trigger t_photographers_status before insert or update on public.photographers
  for each row execute function public.guard_pro_status();
create trigger t_studios_status before insert or update on public.studios
  for each row execute function public.guard_pro_status();

-- Listings: owners may draft, submit and pause. Going live needs admin approval once;
-- after that the owner may pause and resume. Hidden Gem is admin-only.
create or replace function public.guard_place()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() or auth.uid() is null then
    if new.status = 'live' and new.approved_at is null then new.approved_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.hidden_gem := false;
    new.approved_at := null;
    if new.status in ('live', 'paused') then new.status := 'under_review'; end if;
  else
    new.hidden_gem := old.hidden_gem;
    new.approved_at := old.approved_at;
    new.owner_id := old.owner_id;
    if new.status = 'live' and old.status <> 'live' and old.approved_at is null then
      raise exception 'A listing goes live after admin approval' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger t_places_guard before insert or update on public.places
  for each row execute function public.guard_place();

/* ------------------------------------------------------------------ */
/* Rule: photo limit (5 on Basic, 60 on trial/paid)                    */
/* ------------------------------------------------------------------ */

create or replace function public.photo_limit(kind public.page_kind, pid text)
returns int language sql stable security definer set search_path = public as $$
  select case coalesce((select plan from subscriptions where page_kind = kind and page_id = pid), 'basic')
    when 'basic' then 5 else 60 end;
$$;

create or replace function public.enforce_photo_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  used int;
  lim int;
begin
  if not new.published then return new; end if;
  if tg_op = 'UPDATE' and old.published then return new; end if;
  -- Serialize concurrent publishes for the same page.
  perform pg_advisory_xact_lock(hashtext(new.page_kind::text || ':' || new.page_id));
  select count(*) into used from portfolio_photos
    where page_kind = new.page_kind and page_id = new.page_id and published and id <> new.id;
  lim := public.photo_limit(new.page_kind, new.page_id);
  if used >= lim then
    raise exception 'PHOTO_LIMIT: this page can publish up to % photos', lim using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger t_portfolio_limit before insert or update of published on public.portfolio_photos
  for each row execute function public.enforce_photo_limit();

create or replace function public.guard_portfolio_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if public.page_owner(new.page_kind::text, new.page_id) is distinct from auth.uid() then
    raise exception 'Not your page' using errcode = '42501';
  end if;
  new.owner_id := auth.uid();
  return new;
end $$;

create trigger t_portfolio_owner before insert or update on public.portfolio_photos
  for each row execute function public.guard_portfolio_owner();

/* ------------------------------------------------------------------ */
/* Rule: trial and expiry                                              */
/* ------------------------------------------------------------------ */

-- Keep the first 5 published photos (by position); the rest go back to draft.
create or replace function public.enforce_basic(kind public.page_kind, pid text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update subscriptions set plan = 'basic', updated_at = now() where page_kind = kind and page_id = pid;
  update portfolio_photos p set published = false
  from (
    select id, row_number() over (order by position, created_at) as rn
    from portfolio_photos where page_kind = kind and page_id = pid and published
  ) ranked
  where p.id = ranked.id and ranked.rn > 5;
end $$;

-- Start the one free trial a page gets. The page must be published.
-- With RevenueCat (see the revenuecat-webhook function) the store's introductory offer
-- starts the trial; this RPC is the same rule for builds without in-app purchases.
create or replace function public.start_trial(kind public.page_kind, pid text)
returns public.subscriptions language plpgsql security definer set search_path = public as $$
declare
  s public.subscriptions;
begin
  if public.page_owner(kind::text, pid) is distinct from auth.uid() then
    raise exception 'Not your page' using errcode = '42501';
  end if;
  if public.page_status(kind, pid) <> 'published' then
    raise exception 'TRIAL_NOT_PUBLISHED: publish your page before starting the trial' using errcode = 'P0001';
  end if;
  insert into subscriptions (page_kind, page_id, owner_id) values (kind, pid, auth.uid())
    on conflict (page_kind, page_id) do nothing;
  select * into s from subscriptions where page_kind = kind and page_id = pid for update;
  if s.trial_used then
    raise exception 'TRIAL_USED: this page already used its free trial' using errcode = 'P0001';
  end if;
  update subscriptions set plan = 'trial', trial_used = true, trial_start = now(),
    trial_end = now() + interval '2 months', updated_at = now()
    where page_kind = kind and page_id = pid returning * into s;
  return s;
end $$;

-- Runs daily (pg_cron below): trials that ended without payment, and paid plans past
-- their period plus the store's grace period, fall back to Basic.
create or replace function public.expire_subscriptions()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select page_kind, page_id from subscriptions
    where (plan = 'trial' and trial_end < now())
       or (plan = 'paid' and current_period_end is not null and current_period_end < now() - interval '16 days')
  loop
    perform public.enforce_basic(r.page_kind, r.page_id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- A new page gets a Basic subscription row.
create or replace function public.ensure_subscription()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into subscriptions (page_kind, page_id, owner_id)
  values (tg_argv[0]::public.page_kind, new.id, new.owner_id)
  on conflict do nothing;
  return new;
end $$;

create trigger t_photographers_sub after insert on public.photographers
  for each row execute function public.ensure_subscription('photographer');
create trigger t_studios_sub after insert on public.studios
  for each row execute function public.ensure_subscription('studio');

/* ------------------------------------------------------------------ */
/* Rule: requests and conversations                                    */
/* ------------------------------------------------------------------ */

create or replace function public.prepare_booking()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    new.requester_id := coalesce(uid, new.requester_id);
    new.owner_id := public.page_owner(new.kind, new.target_id);
    new.status := 'pending';
    new.offer := null;
    select coalesce(nullif(full_name, ''), 'Client') into new.requester_name from profiles where id = new.requester_id;
    return new;
  end if;
  if uid is null or public.is_admin() then return new; end if;
  -- Nothing but status and offer can change after sending.
  new.requester_id := old.requester_id; new.owner_id := old.owner_id; new.kind := old.kind;
  new.target_id := old.target_id; new.created_at := old.created_at;
  if uid = old.owner_id then
    if new.status not in ('pending', 'offer_received', 'declined', 'confirmed', 'completed') then
      raise exception 'Not allowed' using errcode = '42501';
    end if;
    if new.offer is distinct from old.offer then new.status := 'offer_received'; end if;
  elsif uid = old.requester_id then
    new.offer := old.offer;
    if new.status not in (old.status, 'cancelled', 'confirmed') then
      raise exception 'Not allowed' using errcode = '42501';
    end if;
    if new.status = 'confirmed' and old.status <> 'offer_received' then
      raise exception 'You can confirm only after receiving an offer' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger t_booking_prepare before insert or update on public.booking_requests
  for each row execute function public.prepare_booking();

create or replace function public.prepare_collab()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.requester_id := coalesce(auth.uid(), new.requester_id);
    new.owner_id := public.page_owner('creator', new.creator_id);
    new.status := 'pending';
    select coalesce(nullif(full_name, ''), 'Client') into new.requester_name from profiles where id = new.requester_id;
  elsif auth.uid() is not null and not public.is_admin() then
    new.requester_id := old.requester_id; new.owner_id := old.owner_id; new.creator_id := old.creator_id;
  end if;
  return new;
end $$;

create trigger t_collab_prepare before insert or update on public.collaboration_requests
  for each row execute function public.prepare_collab();

create or replace function public.prepare_conversation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_by := coalesce(auth.uid(), new.created_by);
  if new.target_kind is not null then
    new.other_user := public.page_owner(new.target_kind, new.target_id);
  end if;
  if new.other_user = new.created_by then
    raise exception 'You cannot message your own page' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger t_conversation_prepare before insert on public.conversations
  for each row execute function public.prepare_conversation();

create or replace function public.is_participant(conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from conversations c where c.id = conv and auth.uid() in (c.created_by, c.other_user)
  );
$$;

/* ------------------------------------------------------------------ */
/* Approximate position for private places                             */
/* ------------------------------------------------------------------ */

-- Snaps to a ~1.1 km grid and adds a fixed, per-place offset so the pin cannot be
-- reversed to the real address. Owners and admins still see the exact pin.
create or replace function public.fuzz_coord(v double precision, seed text)
returns double precision language sql immutable as $$
  select round(v / 0.01) * 0.01
    + ((('x' || substr(md5(seed), 1, 8))::bit(32)::int % 1000) / 1000.0) * 0.004;
$$;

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
  p.created_at
from public.places p
where p.status = 'live' or p.owner_id = auth.uid() or public.is_admin();

/* ------------------------------------------------------------------ */
/* Row Level Security                                                  */
/* ------------------------------------------------------------------ */

alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.places enable row level security;
alter table public.place_photos enable row level security;
alter table public.photographers enable row level security;
alter table public.studios enable row level security;
alter table public.creators enable row level security;
alter table public.portfolio_photos enable row level security;
alter table public.subscriptions enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.booking_requests enable row level security;
alter table public.collaboration_requests enable row level security;
alter table public.saved_items enable row level security;

-- profiles: you read and edit only your own row (admins read all).
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

create policy admins_select on public.admins for select using (user_id = auth.uid());

-- places: the base table (exact coordinates) is visible only to the owner and admins.
-- Everyone else reads places_public, which hides private coordinates.
create policy places_owner_select on public.places for select using (owner_id = auth.uid() or public.is_admin());
create policy places_insert on public.places for insert with check (owner_id = auth.uid());
create policy places_update on public.places for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy places_delete on public.places for delete using (owner_id = auth.uid() or public.is_admin());

create policy place_photos_select on public.place_photos for select using (
  exists (select 1 from public.places_public pp where pp.id = place_id)
);
create policy place_photos_write on public.place_photos for all
  using (public.page_owner('place', place_id) = auth.uid() or public.is_admin())
  with check (public.page_owner('place', place_id) = auth.uid() or public.is_admin());

-- pro pages
create policy photographers_select on public.photographers for select
  using (status = 'published' or owner_id = auth.uid() or public.is_admin());
create policy photographers_insert on public.photographers for insert with check (owner_id = auth.uid());
create policy photographers_update on public.photographers for update
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy photographers_delete on public.photographers for delete using (owner_id = auth.uid() or public.is_admin());

create policy studios_select on public.studios for select
  using (status = 'published' or owner_id = auth.uid() or public.is_admin());
create policy studios_insert on public.studios for insert with check (owner_id = auth.uid());
create policy studios_update on public.studios for update
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy studios_delete on public.studios for delete using (owner_id = auth.uid() or public.is_admin());

create policy creators_select on public.creators for select using (open_to_collab or owner_id = auth.uid() or public.is_admin());
create policy creators_insert on public.creators for insert with check (owner_id = auth.uid());
create policy creators_update on public.creators for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy creators_delete on public.creators for delete using (owner_id = auth.uid() or public.is_admin());

create policy portfolio_select on public.portfolio_photos for select using (
  owner_id = auth.uid() or public.is_admin()
  or (published and public.page_status(page_kind, page_id) = 'published')
);
create policy portfolio_insert on public.portfolio_photos for insert with check (owner_id = auth.uid());
create policy portfolio_update on public.portfolio_photos for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy portfolio_delete on public.portfolio_photos for delete using (owner_id = auth.uid() or public.is_admin());

-- subscriptions: read-only for the owner; written by security-definer functions and the service role.
create policy subscriptions_select on public.subscriptions for select using (owner_id = auth.uid() or public.is_admin());

-- conversations and messages: participants only
create policy conversations_select on public.conversations for select using (auth.uid() in (created_by, other_user));
create policy conversations_insert on public.conversations for insert with check (created_by = auth.uid());

create policy messages_select on public.messages for select using (public.is_participant(conversation_id));
create policy messages_insert on public.messages for insert
  with check (sender_id = auth.uid() and public.is_participant(conversation_id));

-- requests: the client who sent it and the owner of the page
create policy booking_select on public.booking_requests for select
  using (auth.uid() in (requester_id, owner_id) or public.is_admin());
create policy booking_insert on public.booking_requests for insert with check (requester_id = auth.uid());
create policy booking_update on public.booking_requests for update using (auth.uid() in (requester_id, owner_id));

create policy collab_select on public.collaboration_requests for select
  using (auth.uid() in (requester_id, owner_id) or public.is_admin());
create policy collab_insert on public.collaboration_requests for insert with check (requester_id = auth.uid());
create policy collab_update on public.collaboration_requests for update using (auth.uid() in (requester_id, owner_id));

create policy saved_all on public.saved_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.places_public to anon, authenticated;

/* ------------------------------------------------------------------ */
/* Admin actions                                                       */
/* ------------------------------------------------------------------ */

create or replace function public.admin_review(what text, target text, approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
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

create or replace function public.admin_set_hidden_gem(place text, value boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update places set hidden_gem = value where id = place;
end $$;

create or replace function public.admin_stats()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return json_build_object(
    'users', (select count(*) from profiles),
    'places', (select count(*) from places where status = 'live'),
    'photographers', (select count(*) from photographers where status = 'published'),
    'studios', (select count(*) from studios where status = 'published'),
    'requests', (select count(*) from booking_requests),
    'trials', (select count(*) from subscriptions where plan = 'trial'),
    'paid', (select count(*) from subscriptions where plan = 'paid')
  );
end $$;

-- Count a profile view (public pages only, never your own).
create or replace function public.record_view(kind public.page_kind, pid text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if kind = 'photographer' then
    update photographers set views = views + 1 where id = pid and status = 'published' and owner_id is distinct from auth.uid();
  else
    update studios set views = views + 1 where id = pid and status = 'published' and owner_id is distinct from auth.uid();
  end if;
end $$;

revoke execute on function public.enforce_basic(public.page_kind, text) from public, anon, authenticated;
revoke execute on function public.expire_subscriptions() from public, anon, authenticated;
