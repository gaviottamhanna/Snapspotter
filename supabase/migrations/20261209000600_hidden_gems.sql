-- Owner's business rules (9 Dec 2026, docs/owner-business-rules-2026-12-09.md), part 6:
-- visitors submit "Hidden Gems" (photo + details). When an admin approves one they earn 50 points.
-- Points turn into a discount code: 100 → 10%, 250 → 25%, 500 → 50%, for a photo session
-- (photographer pages) or a studio booking (studio pages). Photographers and studios choose to
-- accept the codes; they mark a code as used when the client books. Nothing is paid in the app.

/* ------------------------------------------------- notification kinds */

-- Also fixes 'sale_screenshot' (20261209000200), which the old list refused.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'message', 'inquiry', 'collab', 'approved', 'rejected', 'billing', 'admin',
  'sale_screenshot', 'gem_approved', 'gem_rejected', 'code_used'));

/* --------------------------------------------------------------- gems */

create table public.hidden_gems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  region text check (char_length(region) <= 60),
  location text not null check (char_length(location) between 3 and 300),
  description text not null check (char_length(description) between 10 and 2000),
  photo_url text not null check (photo_url ~ '^https://'),
  photo_path text,
  -- The visitor confirms the photo is theirs (PLAN.md Part D: photos must be legally usable).
  own_photo boolean not null check (own_photo),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (char_length(reject_reason) <= 300),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index hidden_gems_status_idx on public.hidden_gems (status, created_at);
create index hidden_gems_user_idx on public.hidden_gems (user_id, created_at desc);
alter table public.hidden_gems enable row level security;

create policy hidden_gems_select on public.hidden_gems for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy hidden_gems_insert on public.hidden_gems for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and reviewed_at is null and reject_reason is null);
-- Only pending gems can be withdrawn by their author; reviews go through admin_review_gem.
create policy hidden_gems_delete on public.hidden_gems for delete to authenticated
  using ((user_id = auth.uid() and status = 'pending') or public.is_admin());
revoke all on public.hidden_gems from anon, authenticated;
grant select, insert, delete on public.hidden_gems to authenticated;

create trigger hidden_gems_active before insert on public.hidden_gems
  for each row execute function public.require_active();

-- At most 5 gems waiting for review per person, so the queue is not flooded.
create or replace function public.guard_gem() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from hidden_gems where user_id = new.user_id and status = 'pending') >= 5 then
    raise exception 'GEM_QUEUE_FULL' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.guard_gem() from public, anon, authenticated;
create trigger hidden_gems_guard before insert on public.hidden_gems
  for each row execute function public.guard_gem();

/* ------------------------------------------------------------- points */

create table public.user_points (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);
alter table public.user_points enable row level security;
create policy user_points_select on public.user_points for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.user_points from anon, authenticated;
grant select on public.user_points to authenticated;

-- History shown to the visitor: "+50 for <gem>", "−100 for a 10% code".
create table public.points_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  delta int not null,
  reason text not null check (reason in ('gem_approved', 'redeemed', 'admin')),
  gem_id uuid references public.hidden_gems (id) on delete set null,
  code text,
  created_at timestamptz not null default now()
);
create index points_events_user_idx on public.points_events (user_id, created_at desc);
alter table public.points_events enable row level security;
create policy points_events_select on public.points_events for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.points_events from anon, authenticated;
grant select on public.points_events to authenticated;

create or replace function public.add_points(p_user uuid, p_delta int, p_reason text, p_gem uuid, p_code text)
returns int language plpgsql security definer set search_path = public as $$
declare b int;
begin
  insert into user_points (user_id, balance) values (p_user, 0) on conflict (user_id) do nothing;
  select balance into b from user_points where user_id = p_user for update;
  if b + p_delta < 0 then
    raise exception 'NOT_ENOUGH_POINTS' using errcode = 'P0001';
  end if;
  update user_points set balance = b + p_delta, updated_at = now() where user_id = p_user;
  insert into points_events (user_id, delta, reason, gem_id, code) values (p_user, p_delta, p_reason, p_gem, p_code);
  return b + p_delta;
end $$;
revoke execute on function public.add_points(uuid, int, text, uuid, text) from public, anon, authenticated;

/* -------------------------------------------------------- admin review */

create or replace function public.admin_review_gem(p_gem uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare g hidden_gems;
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  select * into g from hidden_gems where id = p_gem for update;
  if not found then raise exception 'GEM_NOT_FOUND' using errcode = 'P0001'; end if;
  if g.status <> 'pending' then raise exception 'GEM_ALREADY_REVIEWED' using errcode = 'P0001'; end if;
  update hidden_gems
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else left(p_reason, 300) end,
         reviewed_at = now()
   where id = p_gem;
  if p_approve then
    perform add_points(g.user_id, 50, 'gem_approved', g.id, null);
  end if;
  perform notify(g.user_id, case when p_approve then 'gem_approved' else 'gem_rejected' end,
                 jsonb_build_object('title', g.title, 'gem_id', g.id, 'points', case when p_approve then 50 else 0 end));
end $$;
revoke execute on function public.admin_review_gem(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_gem(uuid, boolean, text) to authenticated;

-- The review queue, with the visitor's name for the admin.
create or replace function public.admin_gems(p_status text default 'pending')
returns table (id uuid, user_id uuid, user_name text, title text, region text, location text, description text,
               photo_url text, status text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'NOT_ADMIN' using errcode = '42501'; end if;
  return query
    select g.id, g.user_id, coalesce(pr.full_name, ''), g.title, g.region, g.location, g.description,
           g.photo_url, g.status, g.created_at
      from hidden_gems g left join profiles pr on pr.id = g.user_id
     where g.status = p_status
     order by g.created_at
     limit 200;
end $$;
revoke execute on function public.admin_gems(text) from public, anon;
grant execute on function public.admin_gems(text) to authenticated;

/* ----------------------------------------------------- discount codes */

create table public.discount_codes (
  code text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  percent_off int not null check (percent_off in (10, 25, 50)),
  points int not null,
  applies_to text not null check (applies_to in ('photo_session', 'studio_booking')),
  used_at timestamptz,
  used_page_kind public.page_kind,
  used_page_id text,
  created_at timestamptz not null default now()
);
create index discount_codes_user_idx on public.discount_codes (user_id, created_at desc);
alter table public.discount_codes enable row level security;
create policy discount_codes_select on public.discount_codes for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.discount_codes from anon, authenticated;
grant select on public.discount_codes to authenticated;

create or replace function public.redeem_points(p_points int, p_applies_to text)
returns text language plpgsql security definer set search_path = public as $$
declare
  pct int := case p_points when 100 then 10 when 250 then 25 when 500 then 50 end;
  c text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '42501'; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if pct is null then raise exception 'BAD_TIER' using errcode = 'P0001'; end if;
  if p_applies_to not in ('photo_session', 'studio_booking') then raise exception 'BAD_TIER' using errcode = 'P0001'; end if;
  -- Easy to read out on WhatsApp: no 0/O or 1/I.
  loop
    c := 'GEM' || pct || '-' || (
      select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
        from generate_series(1, 6));
    exit when not exists (select 1 from discount_codes where code = c);
  end loop;
  perform add_points(auth.uid(), -p_points, 'redeemed', null, c);
  insert into discount_codes (code, user_id, percent_off, points, applies_to) values (c, auth.uid(), pct, p_points, p_applies_to);
  return c;
end $$;
revoke execute on function public.redeem_points(int, text) from public, anon;
grant execute on function public.redeem_points(int, text) to authenticated;

/* ------------------------------------------- pages that accept the codes */

create table public.code_partners (
  page_kind public.page_kind not null,
  page_id text not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (page_kind, page_id)
);
alter table public.code_partners enable row level security;
create policy code_partners_select on public.code_partners for select using (true);
create policy code_partners_insert on public.code_partners for insert to authenticated
  with check (owner_id = auth.uid() and public.page_owner(page_kind::text, page_id) = auth.uid());
create policy code_partners_delete on public.code_partners for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());
revoke all on public.code_partners from anon, authenticated;
grant select on public.code_partners to anon, authenticated;
grant insert, delete on public.code_partners to authenticated;

-- A photographer or studio checks a client's code and, when they book, marks it used.
-- Codes for a photo session work on photographer pages; studio booking codes on studio pages.
create or replace function public.use_discount_code(p_kind public.page_kind, p_page text, p_code text, p_mark boolean)
returns table (percent_off int, applies_to text)
language plpgsql security definer set search_path = public as $$
declare d discount_codes;
begin
  if public.page_owner(p_kind::text, p_page) is distinct from auth.uid() then
    raise exception 'NOT_PAGE_OWNER' using errcode = '42501';
  end if;
  if not exists (select 1 from code_partners cp where cp.page_kind = p_kind and cp.page_id = p_page) then
    raise exception 'CODES_NOT_ACCEPTED' using errcode = 'P0001';
  end if;
  select * into d from discount_codes where code = upper(trim(p_code)) for update;
  if not found then raise exception 'CODE_NOT_FOUND' using errcode = 'P0001'; end if;
  if d.used_at is not null then raise exception 'CODE_USED' using errcode = 'P0001'; end if;
  if d.user_id = auth.uid() then raise exception 'CODE_OWN' using errcode = 'P0001'; end if;
  if (d.applies_to = 'photo_session') <> (p_kind = 'photographer') then
    raise exception 'CODE_WRONG_KIND' using errcode = 'P0001';
  end if;
  if p_mark then
    update discount_codes set used_at = now(), used_page_kind = p_kind, used_page_id = p_page where code = d.code;
    perform notify(d.user_id, 'code_used', jsonb_build_object('code', d.code, 'percent', d.percent_off));
  end if;
  return query select d.percent_off, d.applies_to;
end $$;
revoke execute on function public.use_discount_code(public.page_kind, text, text, boolean) from public, anon;
grant execute on function public.use_discount_code(public.page_kind, text, text, boolean) to authenticated;
