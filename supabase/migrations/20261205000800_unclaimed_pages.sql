/*
 * Unclaimed pages and invites (PLAN.md section 10.D and section 9).
 *
 * Admins create photographer, studio and place pages for people who are not on the app yet
 * (owner_id is null). Each page gets an invite code: snapspotter://claim/<code> and
 * https://snapspotter.app/claim/<code>. The admin sends it on WhatsApp; the app records when
 * the invite was sent, opened and claimed.
 *
 * Claiming: a signed-in user opens the link and asks to claim the page; an admin approves
 * (photographers and studios need a verified ID first). The page then moves to the user, gets
 * the usual id for their account and 2 months of Pro free.
 *
 * Unclaimed pages show no WhatsApp (the number is kept on the invite, for the admin only)
 * and cannot be reviewed (can_review needs an owner).
 */

create table public.page_invites (
  code text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  page_kind text not null check (page_kind in ('photographer', 'studio', 'place')),
  page_id text not null,
  whatsapp text check (whatsapp is null or whatsapp ~ '^961(3[0-9]{6}|(70|71|76|78|79|81)[0-9]{6})$'),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  invited_at timestamptz,
  opened_at timestamptz,
  open_count int not null default 0,
  claim_requested_by uuid references auth.users (id) on delete set null,
  claim_requested_at timestamptz,
  claimed_by uuid references auth.users (id) on delete set null,
  claimed_at timestamptz,
  unique (page_kind, page_id)
);
alter table public.page_invites enable row level security;
create policy page_invites_admin on public.page_invites for all using (public.is_admin()) with check (public.is_admin());

/* ------------------------------- admin tools ------------------------------- */

-- Creates an unclaimed page and its invite. Returns the page id and the invite code.
-- Admins, or scripts using the service role key (scripts/import_pages.ts). The role is read from
-- the request's token: inside security-definer functions current_user is always the owner.
create or replace function public.admin_or_server() returns boolean language sql stable as $$
  select public.is_admin()
    or coalesce(nullif(current_setting('request.jwt.claim.role', true), ''),
                nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role';
$$;

create or replace function public.admin_create_page(
  p_kind text, p_name text, p_region text, p_instagram text default null, p_whatsapp text default null,
  p_type text default null, p_lat double precision default null, p_lng double precision default null)
returns table (page_id text, code text) language plpgsql security definer set search_path = public as $$
declare
  new_id text;
  short text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 10);
begin
  if not public.admin_or_server() then raise exception 'Admins only' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Name is required'; end if;
  if p_kind = 'photographer' then
    new_id := 'ph-u-' || short;
    insert into photographers (id, owner_id, name, regions, lat, lng, status)
    values (new_id, null, trim(p_name), case when p_region is null then '{}' else array[p_region] end, p_lat, p_lng, 'published');
  elsif p_kind = 'studio' then
    new_id := 'st-u-' || short;
    insert into studios (id, owner_id, name, region, lat, lng, status)
    values (new_id, null, trim(p_name), p_region, p_lat, p_lng, 'published');
  elsif p_kind = 'place' then
    new_id := 'pl-u-' || short;
    insert into places (id, owner_id, name, region, type, description, access, price_kind, lat, lng, exact_location_visible, is_rental, status)
    values (new_id, null, trim(p_name), coalesce(p_region, 'Beirut'), coalesce(p_type, 'Nature'), '', 'public', 'free',
            coalesce(p_lat, 33.8938), coalesce(p_lng, 35.5018), true, false, 'live');
  else
    raise exception 'Unknown kind %', p_kind;
  end if;
  if nullif(trim(p_instagram), '') is not null then
    insert into contacts (page_kind, page_id, owner_id, instagram)
    values (p_kind, new_id, null, lower(regexp_replace(trim(p_instagram), '^@', '')));
  end if;
  insert into page_invites (page_kind, page_id, whatsapp) values (p_kind, new_id, nullif(p_whatsapp, ''));
  return query select i.page_id, i.code from page_invites i where i.page_kind = p_kind and i.page_id = new_id;
end $$;

-- Adds a photo (already uploaded by the admin) to an unclaimed page or place.
create or replace function public.admin_add_page_photo(p_kind text, p_id text, p_url text, p_thumb text, p_path text, p_position int default 0)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.admin_or_server() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_kind = 'place' then
    insert into place_photos (place_id, url, thumb_url, storage_path, uploaded_by, is_owner_upload, position)
    values (p_id, p_url, p_thumb, p_path, auth.uid(), true, p_position);
  else
    insert into portfolio_photos (page_kind, page_id, owner_id, url, thumb_url, storage_path, published, position)
    values (p_kind::page_kind, p_id, null, p_url, p_thumb, p_path, p_position < 5, p_position);
  end if;
end $$;

-- The admin tapped "Send invite on WhatsApp".
create or replace function public.admin_mark_invited(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update page_invites set invited_at = coalesce(invited_at, now()) where code = p_code;
end $$;

-- Every photographer, studio and place page with its claim status, for the admin list.
create or replace function public.admin_pages()
returns table (
  page_kind text, page_id text, name text, region text, owner_id uuid, status text, page_status text,
  code text, whatsapp text, instagram text, invited_at timestamptz, opened_at timestamptz, open_count int,
  claim_requested_at timestamptz, claimed_at timestamptz, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
  with pages as (
    select 'photographer'::text as k, p.id, p.name, p.regions[1] as region, p.owner_id, p.status::text as st, p.created_at from photographers p
    union all select 'studio', s.id, s.name, s.region, s.owner_id, s.status::text, s.created_at from studios s
    union all select 'place', l.id, l.name, l.region, l.owner_id, l.status::text, l.created_at from places l
  )
  select pg.k, pg.id, pg.name, pg.region, pg.owner_id,
    case
      when pg.owner_id is null and i.claim_requested_at is not null then 'claim_requested'
      when pg.owner_id is null and i.invited_at is not null then 'invited'
      when pg.owner_id is null then 'unclaimed'
      when pg.st in ('published', 'live') then 'live'
      when exists (select 1 from verifications v where v.user_id = pg.owner_id and v.status = 'verified') then 'verified'
      else 'claimed'
    end,
    pg.st, i.code, i.whatsapp, c.instagram, i.invited_at, i.opened_at, coalesce(i.open_count, 0),
    i.claim_requested_at, i.claimed_at, pg.created_at
  from pages pg
  left join page_invites i on i.page_kind = pg.k and i.page_id = pg.id
  left join contacts c on c.page_kind = pg.k and c.page_id = pg.id
  order by pg.created_at desc;
end $$;

/* ---------------------------- invites and claims ---------------------------- */

-- Anyone opening an invite link: counts the visit and says which page it is for.
create or replace function public.open_invite(p_code text)
returns table (page_kind text, page_id text, name text, claimed boolean)
language plpgsql security definer set search_path = public as $$
declare i page_invites;
begin
  update page_invites set opened_at = coalesce(opened_at, now()), open_count = open_count + 1
    where code = p_code returning * into i;
  if i.code is null then raise exception 'INVITE_NOT_FOUND'; end if;
  return query select i.page_kind, i.page_id,
    (case i.page_kind when 'photographer' then (select x.name from photographers x where x.id = i.page_id)
                      when 'studio' then (select x.name from studios x where x.id = i.page_id)
                      else (select x.name from places x where x.id = i.page_id) end),
    public.page_owner(i.page_kind, i.page_id) is not null;
end $$;
grant execute on function public.open_invite(text) to anon, authenticated;

-- A signed-in user asks to claim the page. An admin approves it (admin_approve_claim).
create or replace function public.request_claim(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  i page_invites;
  a uuid;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  select * into i from page_invites where code = p_code for update;
  if i.code is null then raise exception 'INVITE_NOT_FOUND'; end if;
  if public.page_owner(i.page_kind, i.page_id) is not null then raise exception 'ALREADY_CLAIMED'; end if;
  if i.claim_requested_by is not null and i.claim_requested_by <> auth.uid() then raise exception 'CLAIM_PENDING'; end if;
  if i.page_kind = 'photographer' and exists (select 1 from photographers where owner_id = auth.uid())
     or i.page_kind = 'studio' and exists (select 1 from studios where owner_id = auth.uid()) then
    raise exception 'HAS_PAGE';
  end if;
  update page_invites set claim_requested_by = auth.uid(), claim_requested_at = now() where code = p_code;
  for a in select user_id from admins loop
    perform notify(a, 'admin', jsonb_build_object('title', 'Page claim', 'body', 'Someone asked to claim a page.', 'url', '/admin?tab=pages'));
  end loop;
end $$;
grant execute on function public.request_claim(text) to authenticated;

-- Admin approves (moves the page to the user) or refuses a claim.
create or replace function public.admin_decide_claim(p_code text, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  i page_invites;
  uid uuid;
  new_id text;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select * into i from page_invites where code = p_code for update;
  if i.code is null or i.claim_requested_by is null then raise exception 'No claim to decide'; end if;
  uid := i.claim_requested_by;
  if not p_approve then
    update page_invites set claim_requested_by = null, claim_requested_at = null where code = p_code;
    perform notify(uid, 'rejected', jsonb_build_object('name', 'Your page claim', 'url', '/'));
    return null;
  end if;
  if i.page_kind in ('photographer', 'studio')
     and not exists (select 1 from verifications v where v.user_id = uid and v.status = 'verified') then
    raise exception 'ID_NOT_VERIFIED';
  end if;

  new_id := i.page_id;
  if i.page_kind in ('photographer', 'studio') then
    -- The app finds a user's page by the id made from their account ("ph-<user id>").
    new_id := case i.page_kind when 'photographer' then 'ph-' else 'st-' end || uid::text;
    if i.page_kind = 'photographer' then
      update photographers set id = new_id, owner_id = uid where id = i.page_id;
      update studios set photographer_id = new_id where photographer_id = i.page_id;
    else
      update studios set id = new_id, owner_id = uid where id = i.page_id;
      update photographers set studio_id = new_id where studio_id = i.page_id;
    end if;
    update portfolio_photos set page_id = new_id, owner_id = uid where page_kind::text = i.page_kind and page_id = i.page_id;
    update subscriptions set page_id = new_id, owner_id = uid where page_kind::text = i.page_kind and page_id = i.page_id;
    update saved_items set item_id = new_id where kind::text = i.page_kind and item_id = i.page_id;
    update analytics_events set page_id = new_id where page_kind = i.page_kind and page_id = i.page_id;
    update reviews set page_id = new_id where page_kind = i.page_kind and page_id = i.page_id;
  else
    update places set owner_id = uid where id = i.page_id;
    update place_photos set uploaded_by = uid where place_id = i.page_id and is_owner_upload;
  end if;

  -- Contacts move with the page; the WhatsApp number from the invite becomes the page's.
  update contacts set page_id = new_id, owner_id = uid where page_kind = i.page_kind and page_id = i.page_id;
  insert into contacts (page_kind, page_id, owner_id, whatsapp)
  values (i.page_kind, new_id, uid, i.whatsapp)
  on conflict (page_kind, page_id) do update set owner_id = uid, whatsapp = coalesce(contacts.whatsapp, excluded.whatsapp);

  update page_invites set page_id = new_id, claimed_by = uid, claimed_at = now() where code = p_code;

  -- 2 months of Pro free, as promised in the invite.
  if i.page_kind in ('photographer', 'studio') then
    insert into subscriptions (page_kind, page_id, owner_id, plan, trial_used, trial_start, trial_end)
    values (i.page_kind::page_kind, new_id, uid, 'trial', true, now(), now() + interval '2 months')
    on conflict (page_kind, page_id) do update set plan = 'trial', trial_used = true, trial_start = now(),
      trial_end = now() + interval '2 months', owner_id = uid, updated_at = now()
      where subscriptions.plan = 'basic';
  end if;
  perform notify(uid, 'approved', jsonb_build_object('name', 'Your page', 'url', '/'));
  return new_id;
end $$;
