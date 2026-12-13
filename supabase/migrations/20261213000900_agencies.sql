-- Owner (13 Dec 2026): marketing / advertising agencies (they manage pages, make ads...).
-- An "Agency" role at sign-up and in Account; each agency has one page with its services and
-- packages (name, price, what's included). People pick a package and contact the agency on
-- WhatsApp (nothing is paid or booked in the app). An admin approves each new agency page.
-- The WhatsApp number is never readable directly: only through agency_contact().

alter table public.profiles drop constraint if exists profiles_roles_check;
alter table public.profiles add constraint profiles_roles_check
  check (roles <@ array['explorer', 'photographer', 'studio', 'creator', 'location_owner', 'agency']::text[]);

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  logo_url text check (logo_url ~ '^https://'),
  about text check (char_length(about) <= 1500),
  services text[] not null default '{}' check (
    services <@ array['social_media', 'ads', 'content', 'branding', 'photo_video', 'influencer', 'web', 'events', 'other']::text[]
    and cardinality(services) <= 9),
  region text check (char_length(region) <= 60),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  website text check (website ~ '^https://' and char_length(website) <= 200),
  photos text[] not null default '{}' check (cardinality(photos) <= 6),
  -- [{ "name": "Starter", "price_usd": 300, "period": "month" | "once", "includes": "12 posts..." }]
  packages jsonb not null default '[]' check (jsonb_typeof(packages) = 'array' and jsonb_array_length(packages) <= 8),
  whatsapp text not null check (whatsapp ~ '^\+[0-9]{8,15}$'),
  status text not null default 'pending' check (status in ('pending', 'published', 'declined')),
  paused boolean not null default false, -- the owner hides their own page
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index agencies_list_idx on public.agencies (created_at desc) where status = 'published' and not paused;
alter table public.agencies enable row level security;

revoke all on public.agencies from anon, authenticated;
grant select (id, owner_id, name, logo_url, about, services, region, instagram, website, photos, packages, status, paused, created_at, updated_at)
  on public.agencies to anon, authenticated;
grant insert (name, logo_url, about, services, region, instagram, website, photos, packages, whatsapp, paused) on public.agencies to authenticated;
grant update (name, logo_url, about, services, region, instagram, website, photos, packages, whatsapp, paused, status) on public.agencies to authenticated;
grant delete on public.agencies to authenticated;

create policy agencies_read on public.agencies for select using (
  (status = 'published' and not paused and public.is_active_user(owner_id)
    and (auth.uid() is null or not public.has_blocked(owner_id, auth.uid())))
  or owner_id = auth.uid() or public.is_admin());
create policy agencies_insert on public.agencies for insert to authenticated with check (owner_id = auth.uid());
create policy agencies_update on public.agencies for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy agencies_delete on public.agencies for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

-- Runs as the caller so current_user tells users from the server.
create or replace function public.guard_agency() returns trigger
language plpgsql set search_path = public as $$
declare
  privileged boolean := public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin');
  p jsonb;
begin
  -- Each package: a name (2-60), a price (0-1,000,000 or none), month/once, and up to 500 characters of what's included.
  for p in select * from jsonb_array_elements(new.packages) loop
    if jsonb_typeof(p) <> 'object'
       or char_length(btrim(coalesce(p->>'name', ''))) not between 2 and 60
       or (p ? 'price_usd' and jsonb_typeof(p->'price_usd') not in ('number', 'null'))
       or (jsonb_typeof(p->'price_usd') = 'number' and ((p->>'price_usd')::numeric < 0 or (p->>'price_usd')::numeric > 1000000))
       or coalesce(p->>'period', 'once') not in ('month', 'once')
       or char_length(coalesce(p->>'includes', '')) > 500 then
      raise exception 'BAD_PACKAGE' using errcode = 'P0001';
    end if;
  end loop;
  if privileged then new.updated_at := now(); return new; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if tg_op = 'INSERT' then
    if not public.account_confirmed(auth.uid()) then
      raise exception 'AGENCY_VERIFY: confirm your email or phone first' using errcode = '42501';
    end if;
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.created_at := now();
  else
    new.id := old.id;
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    -- Only an admin approves; a declined page goes back to waiting when the owner edits it.
    new.status := case when old.status = 'declined' then 'pending' else old.status end;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger t_agency_guard before insert or update on public.agencies
  for each row execute function public.guard_agency();

-- Admin approves or declines; the owner gets a notification.
create or replace function public.review_agency(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare a agencies%rowtype;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  update agencies set status = case when p_approve then 'published' else 'declined' end
    where id = p_id returning * into a;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform notify(a.owner_id, case when p_approve then 'approved' else 'rejected' end,
    jsonb_build_object('target', a.name, 'url', '/agency/' || a.id));
end $$;
revoke execute on function public.review_agency(uuid, boolean) from public, anon;
grant execute on function public.review_agency(uuid, boolean) to authenticated;

-- Taps on "Contact on WhatsApp": a daily limit stops number harvesting.
create table public.agency_contact_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  agency_id uuid not null references public.agencies (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index agency_contact_events_user_idx on public.agency_contact_events (user_id, created_at desc);
alter table public.agency_contact_events enable row level security;
revoke all on public.agency_contact_events from anon, authenticated;

create or replace function public.agency_contact(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  a agencies%rowtype;
  today int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select * into a from agencies where id = p_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if a.owner_id = auth.uid() or public.is_admin() then return a.whatsapp; end if;
  if a.status <> 'published' or a.paused or not public.is_active_user(a.owner_id) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if public.has_blocked(a.owner_id, auth.uid()) then raise exception 'BLOCKED' using errcode = '42501'; end if;
  select count(distinct agency_id) into today from agency_contact_events
    where user_id = auth.uid() and created_at > now() - interval '1 day' and agency_id <> p_id;
  if today >= 40 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
  insert into agency_contact_events (user_id, agency_id) values (auth.uid(), p_id);
  return a.whatsapp;
end $$;
revoke execute on function public.agency_contact(uuid) from public, anon;
grant execute on function public.agency_contact(uuid) to authenticated;

-- Reports can point at an agency page.
do $$
declare def text;
begin
  select pg_get_constraintdef(oid) into def from pg_constraint where conname = 'reports_target_kind_check';
  if def is not null and def not like '%agency%' then
    execute 'alter table public.reports drop constraint reports_target_kind_check';
    execute 'alter table public.reports add constraint reports_target_kind_check ' ||
      replace(def, '''gear''::text', '''gear''::text, ''agency''::text');
  end if;
end $$;
