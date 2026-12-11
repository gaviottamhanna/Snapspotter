-- Owner (11 Dec 2026): in the Sales tab, two options: "Sell photos" (the existing protected
-- photo sales) and "Sell equipment". Equipment is a simple second-hand board: anyone with a
-- confirmed account lists a camera, lens, light... with photos and a price; buyers reach the
-- seller on WhatsApp (nothing is paid in the app). The seller's number is revealed only to
-- signed-in users who tap, with a daily limit, like page contacts.

create table public.gear_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  seller_name text not null default '',
  title text not null check (char_length(btrim(title)) between 2 and 100),
  category text not null check (category in ('camera', 'lens', 'lighting', 'drone', 'tripod', 'audio', 'bag', 'accessory', 'other')),
  condition text not null check (condition in ('new', 'like_new', 'good', 'fair')),
  price_usd numeric(10, 2) check (price_usd > 0 and price_usd <= 100000),
  details text check (char_length(details) <= 1000),
  region text check (char_length(region) <= 60),
  photos text[] not null check (cardinality(photos) between 1 and 4),
  thumb_url text check (thumb_url ~ '^https://'),
  whatsapp text not null check (whatsapp ~ '^\+[0-9]{8,15}$'),
  status text not null default 'listed' check (status in ('listed', 'sold', 'hidden')),
  hidden boolean not null default false, -- moderation (reports), not the seller's own "hide"
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gear_items_list_idx on public.gear_items (created_at desc) where status in ('listed', 'sold') and not hidden;
create index gear_items_owner_idx on public.gear_items (owner_id, created_at desc);
alter table public.gear_items enable row level security;

-- The WhatsApp number is never readable directly: only through gear_contact().
revoke all on public.gear_items from anon, authenticated;
grant select (id, owner_id, seller_name, title, category, condition, price_usd, details, region, photos, thumb_url, status, hidden, created_at, updated_at)
  on public.gear_items to anon, authenticated;
grant insert (title, category, condition, price_usd, details, region, photos, thumb_url, whatsapp) on public.gear_items to authenticated;
grant update (title, category, condition, price_usd, details, region, photos, thumb_url, whatsapp, status) on public.gear_items to authenticated;
grant delete on public.gear_items to authenticated;

create policy gear_read on public.gear_items for select using (
  (status in ('listed', 'sold') and not hidden and public.is_active_user(owner_id)
    and (auth.uid() is null or not public.has_blocked(owner_id, auth.uid())))
  or owner_id = auth.uid() or public.is_admin());
create policy gear_insert on public.gear_items for insert to authenticated with check (owner_id = auth.uid());
create policy gear_update on public.gear_items for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy gear_delete on public.gear_items for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

-- Email or phone confirmed (auth.users is not readable by the caller).
create or replace function public.account_confirmed(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from auth.users u where u.id = p_user and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null));
$$;
revoke execute on function public.account_confirmed(uuid) from public, anon;
grant execute on function public.account_confirmed(uuid) to authenticated;

-- Runs as the caller (not security definer) so current_user tells users from the server.
create or replace function public.guard_gear_item() returns trigger
language plpgsql set search_path = public as $$
declare
  privileged boolean := public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin')
    or current_setting('snapspotter.auto_hide', true) = 'on';
  active int;
  today int;
begin
  if tg_op = 'INSERT' then
    if privileged and current_user in ('service_role', 'postgres', 'supabase_admin') then return new; end if;
    if not public.is_active_user(auth.uid()) then raise exception 'Account not active' using errcode = '42501'; end if;
    if not public.account_confirmed(auth.uid()) then
      raise exception 'GEAR_VERIFY: confirm your email or phone first' using errcode = '42501';
    end if;
    new.owner_id := auth.uid();
    new.hidden := false;
    new.status := 'listed';
    new.created_at := now();
    new.updated_at := now();
    select coalesce(nullif(split_part(btrim(full_name), ' ', 1), ''), '') into new.seller_name from profiles where id = auth.uid();
    new.seller_name := coalesce(new.seller_name, '');
    perform pg_advisory_xact_lock(hashtext('gear:' || auth.uid()::text));
    select count(*) filter (where status = 'listed'), count(*) filter (where created_at > now() - interval '1 day')
      into active, today from gear_items where owner_id = auth.uid();
    if active >= 20 then raise exception 'GEAR_LIMIT: 20 items listed at once' using errcode = 'P0001'; end if;
    if today >= 10 then raise exception 'RATE_LIMIT: 10 items a day' using errcode = 'P0001'; end if;
    return new;
  end if;
  -- UPDATE
  new.id := old.id;
  new.owner_id := old.owner_id;
  new.seller_name := old.seller_name;
  new.created_at := old.created_at;
  if not privileged then new.hidden := old.hidden; end if;
  new.updated_at := now();
  return new;
end $$;
create trigger t_gear_guard before insert or update on public.gear_items
  for each row execute function public.guard_gear_item();

-- Taps on "Buy on WhatsApp": a daily limit stops number harvesting.
create table public.gear_contact_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.gear_items (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index gear_contact_events_user_idx on public.gear_contact_events (user_id, created_at desc);
alter table public.gear_contact_events enable row level security;
revoke all on public.gear_contact_events from anon, authenticated;

create or replace function public.gear_contact(p_item uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  it gear_items%rowtype;
  today int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select * into it from gear_items where id = p_item;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if it.owner_id = auth.uid() or public.is_admin() then return it.whatsapp; end if;
  if it.status <> 'listed' or it.hidden or not public.is_active_user(it.owner_id) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if public.has_blocked(it.owner_id, auth.uid()) then raise exception 'BLOCKED' using errcode = '42501'; end if;
  select count(distinct item_id) into today from gear_contact_events
    where user_id = auth.uid() and created_at > now() - interval '1 day' and item_id <> p_item;
  if today >= 40 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
  insert into gear_contact_events (user_id, item_id) values (auth.uid(), p_item);
  return it.whatsapp;
end $$;
revoke execute on function public.gear_contact(uuid) from public, anon;
grant execute on function public.gear_contact(uuid) to authenticated;

/* ---------------------------- reports ---------------------------- */

alter table public.reports drop constraint if exists reports_target_kind_check;
alter table public.reports add constraint reports_target_kind_check check (target_kind in
  ('photographer', 'studio', 'creator', 'place', 'review', 'message', 'conversation', 'photo', 'user', 'story', 'gear'));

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
    when 'story' then select owner_id into r from pro_stories where id::text = p_id;
    when 'gear' then select owner_id into r from gear_items where id::text = p_id;
    when 'user' then r := p_id::uuid;
    else r := public.page_owner(p_kind, p_id);
  end case;
  return r;
end $$;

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
    when 'story' then update pro_stories set hidden = p_hidden where id::text = p_id;
    when 'gear' then update gear_items set hidden = p_hidden where id::text = p_id;
    else null; -- messages, conversations and users are handled by account actions
  end case;
  perform set_config('snapspotter.auto_hide', 'off', true);
end $$;
revoke execute on function public.hide_content(text, text, boolean) from public, anon, authenticated;

create or replace function public.report_target_label(p_kind text, p_id text)
returns text language plpgsql stable security definer set search_path = public as $$
declare r text;
begin
  case p_kind
    when 'photographer' then select name into r from photographers where id = p_id;
    when 'studio' then select name into r from studios where id = p_id;
    when 'creator' then select name into r from creators where id = p_id;
    when 'place' then select name into r from places where id = p_id;
    when 'review' then select left(text, 200) into r from reviews where id::text = p_id;
    when 'message' then select left(text, 200) into r from messages where id::text = p_id;
    when 'conversation' then select left(context, 200) into r from conversations where id::text = p_id;
    when 'photo' then select coalesce(page_id, '') into r from portfolio_photos where id::text = p_id;
    when 'story' then select coalesce(caption, url) into r from pro_stories where id::text = p_id;
    when 'gear' then select title into r from gear_items where id::text = p_id;
    when 'user' then select full_name into r from profiles where id::text = p_id;
    else r := null;
  end case;
  return r;
end $$;
revoke execute on function public.report_target_label(text, text) from public, anon, authenticated;

create or replace function public.report_target_hidden(p_kind text, p_id text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare r boolean;
begin
  case p_kind
    when 'photographer' then select hidden into r from photographers where id = p_id;
    when 'studio' then select hidden into r from studios where id = p_id;
    when 'creator' then select hidden into r from creators where id = p_id;
    when 'place' then select hidden into r from places where id = p_id;
    when 'review' then select hidden into r from reviews where id::text = p_id;
    when 'photo' then select hidden into r from portfolio_photos where id::text = p_id;
    when 'story' then select hidden into r from pro_stories where id::text = p_id;
    when 'gear' then select hidden into r from gear_items where id::text = p_id;
    else r := false;
  end case;
  return coalesce(r, false);
end $$;
revoke execute on function public.report_target_hidden(text, text) from public, anon, authenticated;
