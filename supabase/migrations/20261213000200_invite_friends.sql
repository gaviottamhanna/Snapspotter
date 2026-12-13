-- Owner (13 Dec 2026): "invite a friend photographer or studio and get a discount, collect points".
-- Every user has an invite code. A new photographer or studio types a friend's code; when their page
-- goes live (admin approval), the friend gets 100 points and they get 50. Points buy a Featured spot
-- on Explore for a page: 200 points = 7 days, 500 points = 30 days (owner chose Featured).
-- The existing 100/250/500 discount codes keep working with the same points.

/* -------------------------------------------------------------- points */

alter table public.points_events drop constraint if exists points_events_reason_check;
alter table public.points_events add constraint points_events_reason_check
  check (reason in ('gem_approved', 'redeemed', 'admin', 'referral', 'referral_welcome', 'boost'));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'message', 'inquiry', 'collab', 'approved', 'rejected', 'billing', 'admin',
  'sale_screenshot', 'gem_approved', 'gem_rejected', 'code_used', 'referral'));

/* --------------------------------------------------------------- codes */

create table public.referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
create policy referral_codes_select on public.referral_codes for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.referral_codes from anon, authenticated;
grant select on public.referral_codes to authenticated;

create table public.referrals (
  invited uuid primary key references auth.users (id) on delete cascade,
  referrer uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  rewarded_at timestamptz,
  check (invited <> referrer)
);
create index referrals_referrer_idx on public.referrals (referrer);
alter table public.referrals enable row level security;
create policy referrals_select on public.referrals for select to authenticated
  using (invited = auth.uid() or referrer = auth.uid() or public.is_admin());
revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;

-- My invite code, made the first time it is asked for. Easy to read out: no 0/O or 1/I.
create or replace function public.my_referral_code()
returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '42501'; end if;
  select code into c from referral_codes where user_id = auth.uid();
  if c is not null then return c; end if;
  loop
    c := 'SNAP-' || (
      select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
        from generate_series(1, 5));
    exit when not exists (select 1 from referral_codes where code = c);
  end loop;
  insert into referral_codes (user_id, code) values (auth.uid(), c) on conflict (user_id) do nothing;
  return (select code from referral_codes where user_id = auth.uid());
end $$;
revoke execute on function public.my_referral_code() from public, anon;
grant execute on function public.my_referral_code() to authenticated;

-- A new user types the code of the friend who invited them. Once only, within 30 days of signing up,
-- and before they have a live page (the points come when their first page goes live).
create or replace function public.use_referral_code(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r uuid;
begin
  if me is null then raise exception 'NOT_SIGNED_IN' using errcode = '42501'; end if;
  if not public.is_active_user(me) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  select user_id into r from referral_codes where code = upper(btrim(p_code));
  if r is null then raise exception 'CODE_NOT_FOUND' using errcode = 'P0001'; end if;
  if r = me then raise exception 'OWN_CODE' using errcode = 'P0001'; end if;
  if exists (select 1 from referrals where invited = me) then raise exception 'ALREADY_USED' using errcode = 'P0001'; end if;
  if exists (select 1 from referrals where invited = r and referrer = me) then raise exception 'OWN_CODE' using errcode = 'P0001'; end if;
  if (select created_at from auth.users where id = me) < now() - interval '30 days' then
    raise exception 'TOO_LATE' using errcode = 'P0001';
  end if;
  if exists (select 1 from photographers where owner_id = me and status = 'published')
     or exists (select 1 from studios where owner_id = me and status = 'published') then
    raise exception 'TOO_LATE' using errcode = 'P0001';
  end if;
  insert into referrals (invited, referrer) values (me, r);
  return coalesce((select nullif(full_name, '') from profiles where id = r), 'SnapSpotter');
end $$;
revoke execute on function public.use_referral_code(text) from public, anon;
grant execute on function public.use_referral_code(text) to authenticated;

-- How many friends I invited, and how many of them already earned me points.
create or replace function public.my_referrals()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'invited', (select count(*) from referrals where referrer = auth.uid()),
    'rewarded', (select count(*) from referrals where referrer = auth.uid() and rewarded_at is not null),
    'used_code', exists (select 1 from referrals where invited = auth.uid()));
$$;
revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

-- First page of an invited user goes live: points for both, once.
create or replace function public.referral_reward()
returns trigger language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if new.owner_id is null or new.status <> 'published' then return new; end if;
  if tg_op = 'UPDATE' and old.status = 'published' then return new; end if;
  update referrals set rewarded_at = now()
   where invited = new.owner_id and rewarded_at is null
  returning referrer into r;
  if r is null then return new; end if;
  perform add_points(r, 100, 'referral', null, null);
  perform add_points(new.owner_id, 50, 'referral_welcome', null, null);
  perform notify(r, 'referral', jsonb_build_object('name', new.name, 'points', 100));
  return new;
end $$;
revoke execute on function public.referral_reward() from public, anon, authenticated;

create trigger photographers_referral_reward after insert or update of status on public.photographers
  for each row execute function public.referral_reward();
create trigger studios_referral_reward after insert or update of status on public.studios
  for each row execute function public.referral_reward();

/* ------------------------------------------------- Featured with points */

create table public.page_boosts (
  id bigint generated always as identity primary key,
  page_kind public.page_kind not null,
  page_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  points int not null,
  featured_until timestamptz not null,
  created_at timestamptz not null default now()
);
create index page_boosts_page_idx on public.page_boosts (page_kind, page_id, featured_until desc);
alter table public.page_boosts enable row level security;
create policy page_boosts_select on public.page_boosts for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.page_boosts from anon, authenticated;
grant select on public.page_boosts to authenticated;

-- Pages featured with points right now (public, read-only).
create view public.boosted_pages as
  select page_kind::text as page_kind, page_id, max(featured_until) as featured_until
    from public.page_boosts where featured_until > now() group by page_kind, page_id;
revoke all on public.boosted_pages from anon, authenticated, public;
grant select on public.boosted_pages to anon, authenticated;

-- 200 points = 7 days, 500 points = 30 days, added after any time already left.
create or replace function public.redeem_boost(p_kind public.page_kind, p_page text, p_points int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  days int := case p_points when 200 then 7 when 500 then 30 end;
  live boolean;
  start_at timestamptz;
  until_at timestamptz;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN' using errcode = '42501'; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if days is null or p_kind not in ('photographer', 'studio') then raise exception 'BAD_TIER' using errcode = 'P0001'; end if;
  if public.page_owner(p_kind::text, p_page) is distinct from auth.uid() then raise exception 'NOT_YOUR_PAGE' using errcode = '42501'; end if;
  live := case p_kind
    when 'photographer' then exists (select 1 from photographers where id = p_page and status = 'published' and not hidden)
    else exists (select 1 from studios where id = p_page and status = 'published' and not hidden) end;
  if not live then raise exception 'PAGE_NOT_LIVE' using errcode = 'P0001'; end if;
  start_at := greatest(now(), coalesce((select max(featured_until) from page_boosts where page_kind = p_kind and page_id = p_page), now()));
  until_at := start_at + make_interval(days => days);
  perform add_points(auth.uid(), -p_points, 'boost', null, p_kind::text || ':' || p_page);
  insert into page_boosts (page_kind, page_id, user_id, points, featured_until) values (p_kind, p_page, auth.uid(), p_points, until_at);
  return until_at;
end $$;
revoke execute on function public.redeem_boost(public.page_kind, text, int) from public, anon;
grant execute on function public.redeem_boost(public.page_kind, text, int) to authenticated;
