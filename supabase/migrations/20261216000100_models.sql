-- Owner (16 Dec 2026): models (fashion, commercial, food / hands, beauty...) get their own section
-- next to Photographers / Studios / Film making / Influencers / Agencies. 18+ only, free for now,
-- an admin approves each page. Fields: gender, age, type of modelling, height, region, photos.
-- People contact the model on WhatsApp; the number is only readable through model_contact().

alter table public.profiles drop constraint if exists profiles_roles_check;
alter table public.profiles add constraint profiles_roles_check
  check (roles <@ array['explorer', 'photographer', 'studio', 'creator', 'location_owner', 'agency', 'model']::text[]);

create table public.models (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  photo_url text check (photo_url ~ '^https://'),
  about text check (char_length(about) <= 1000),
  types text[] not null default '{}' check (
    types <@ array['fashion', 'commercial', 'beauty', 'food_hands', 'fitness', 'bridal', 'lifestyle', 'editorial', 'runway', 'other']::text[]
    and cardinality(types) between 1 and 10),
  gender text not null check (gender in ('female', 'male')),
  -- The age is shown, the year is stored so it stays right. 18+ is checked in guard_model().
  birth_year int not null check (birth_year between 1900 and 2100),
  height_cm int check (height_cm between 100 and 230),
  experience text not null default 'new' check (experience in ('new', 'some', 'pro')),
  region text check (char_length(region) <= 60),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  rate_from_usd numeric check (rate_from_usd between 0 and 100000),
  photos text[] not null default '{}' check (cardinality(photos) <= 10),
  adult_confirmed boolean not null default false check (adult_confirmed),
  whatsapp text not null check (whatsapp ~ '^\+[0-9]{8,15}$'),
  status text not null default 'pending' check (status in ('pending', 'published', 'declined')),
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index models_list_idx on public.models (created_at desc) where status = 'published' and not paused;
alter table public.models enable row level security;

revoke all on public.models from anon, authenticated;
grant select (id, owner_id, name, photo_url, about, types, gender, birth_year, height_cm, experience, region, instagram,
  rate_from_usd, photos, status, paused, created_at, updated_at) on public.models to anon, authenticated;
grant insert (name, photo_url, about, types, gender, birth_year, height_cm, experience, region, instagram, rate_from_usd,
  photos, adult_confirmed, whatsapp, paused) on public.models to authenticated;
grant update (name, photo_url, about, types, gender, birth_year, height_cm, experience, region, instagram, rate_from_usd,
  photos, adult_confirmed, whatsapp, paused, status) on public.models to authenticated;
grant delete on public.models to authenticated;

create policy models_read on public.models for select using (
  (status = 'published' and not paused and public.is_active_user(owner_id)
    and (auth.uid() is null or not public.has_blocked(owner_id, auth.uid())))
  or owner_id = auth.uid() or public.is_admin());
create policy models_insert on public.models for insert to authenticated with check (owner_id = auth.uid());
create policy models_update on public.models for update to authenticated
  using (owner_id = auth.uid() or public.is_admin()) with check (owner_id = auth.uid() or public.is_admin());
create policy models_delete on public.models for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

-- Runs as the caller so current_user tells users from the server.
create or replace function public.guard_model() returns trigger
language plpgsql set search_path = public as $$
declare
  privileged boolean := public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin');
begin
  -- 18 or older: born this year minus 18 or earlier (a few months' doubt is fine; the admin checks too).
  if new.birth_year > extract(year from now())::int - 18 then
    raise exception 'MODEL_UNDER_18' using errcode = '23514';
  end if;
  if privileged then new.updated_at := now(); return new; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if tg_op = 'INSERT' then
    if not public.account_confirmed(auth.uid()) then
      raise exception 'MODEL_VERIFY: confirm your email or phone first' using errcode = '42501';
    end if;
    new.owner_id := auth.uid();
    new.status := 'pending';
    new.created_at := now();
  else
    new.id := old.id;
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    -- Only an admin approves. A declined page, or a change to the photos, waits for an admin again.
    new.status := case
      when old.status = 'declined' then 'pending'
      when old.status = 'published' and (new.photo_url is distinct from old.photo_url or new.photos is distinct from old.photos) then 'pending'
      else old.status end;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger t_model_guard before insert or update on public.models
  for each row execute function public.guard_model();

create or replace function public.review_model(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare m models%rowtype;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  update models set status = case when p_approve then 'published' else 'declined' end
    where id = p_id returning * into m;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  perform notify(m.owner_id, case when p_approve then 'approved' else 'rejected' end,
    jsonb_build_object('target', m.name, 'url', '/model/' || m.id));
end $$;
revoke execute on function public.review_model(uuid, boolean) from public, anon;
grant execute on function public.review_model(uuid, boolean) to authenticated;

-- Taps on "Contact on WhatsApp": a daily limit stops number harvesting.
create table public.model_contact_events (
  user_id uuid not null references auth.users (id) on delete cascade,
  model_id uuid not null references public.models (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index model_contact_events_user_idx on public.model_contact_events (user_id, created_at desc);
alter table public.model_contact_events enable row level security;
revoke all on public.model_contact_events from anon, authenticated;

create or replace function public.model_contact(p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  m models%rowtype;
  today int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select * into m from models where id = p_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if m.owner_id = auth.uid() or public.is_admin() then return m.whatsapp; end if;
  if m.status <> 'published' or m.paused or not public.is_active_user(m.owner_id) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if public.has_blocked(m.owner_id, auth.uid()) then raise exception 'BLOCKED' using errcode = '42501'; end if;
  -- Models get a lower daily limit than agencies: 20 different models a day per person.
  select count(distinct model_id) into today from model_contact_events
    where user_id = auth.uid() and created_at > now() - interval '1 day' and model_id <> p_id;
  if today >= 20 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
  insert into model_contact_events (user_id, model_id) values (auth.uid(), p_id);
  return m.whatsapp;
end $$;
revoke execute on function public.model_contact(uuid) from public, anon;
grant execute on function public.model_contact(uuid) to authenticated;

-- Reports can point at a model page.
do $$
declare def text;
begin
  select pg_get_constraintdef(oid) into def from pg_constraint where conname = 'reports_target_kind_check';
  if def is not null and def not like '%''model''%' then
    execute 'alter table public.reports drop constraint reports_target_kind_check';
    execute 'alter table public.reports add constraint reports_target_kind_check ' ||
      replace(def, '''agency''::text', '''agency''::text, ''model''::text');
  end if;
end $$;
