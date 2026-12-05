-- Section 9 "Make the subscription worth paying".
--  * Pro = a page on the free trial or paid plan. Everyone may see which pages are Pro (badge, ranking).
--  * Pro pages may turn off their optional "Featured" spot on the home feed (on by default).
--  * Pro portfolios have no practical photo limit (a high cap stays against abuse); Basic keeps 5.
--  * Basic pages see only their view count in statistics; Pro and admins see everything.
--  * Featured places: location owners ask; an admin features the place for a number of days.

/* ---------------------------- who is Pro ---------------------------- */

create or replace function public.is_pro_page(p_kind text, p_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from subscriptions where page_kind::text = p_kind and page_id = p_id and plan in ('trial', 'paid'));
$$;

alter table public.photographers add column featured boolean not null default true;
alter table public.studios add column featured boolean not null default true;

-- Public list of Pro pages (no plan details, no dates, no store).
create view public.pro_pages as
  select s.page_kind::text as page_kind, s.page_id,
         case s.page_kind when 'photographer' then coalesce(p.featured, true) else coalesce(st.featured, true) end as featured
  from public.subscriptions s
  left join public.photographers p on s.page_kind = 'photographer' and p.id = s.page_id
  left join public.studios st on s.page_kind = 'studio' and st.id = s.page_id
  where s.plan in ('trial', 'paid');
grant select on public.pro_pages to anon, authenticated;

/* ---------------------------- photo limit ---------------------------- */

-- "Unlimited" for Pro; 1000 stops a script from filling storage.
create or replace function public.photo_limit(kind public.page_kind, pid text)
returns int language sql stable security definer set search_path = public as $$
  select case coalesce((select plan from subscriptions where page_kind = kind and page_id = pid), 'basic')
    when 'basic' then 5 else 1000 end;
$$;

/* ---------------------------- statistics ---------------------------- */

alter function public.page_stats(text, text, int) rename to page_stats_full;
revoke execute on function public.page_stats_full(text, text, int) from public, anon, authenticated;

create or replace function public.page_stats(p_kind text, p_id text, p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  full_stats jsonb := public.page_stats_full(p_kind, p_id, p_days); -- checks that it is my page
begin
  -- Photographer and studio pages on Basic see only the view count (creators and places see all).
  if p_kind in ('photographer', 'studio') and not public.is_pro_page(p_kind, p_id) and not public.is_admin() then
    return jsonb_build_object(
      'limited', true, 'views', full_stats -> 'views', 'visitors', 0, 'whatsapp', 0, 'instagram', 0, 'inquiries', 0, 'saves', 0,
      'rating', full_stats -> 'rating', 'reviews', full_stats -> 'reviews', 'period_rating', null, 'period_reviews', 0,
      'daily', '[]'::jsonb, 'sources', '[]'::jsonb, 'terms', '[]'::jsonb);
  end if;
  return full_stats || jsonb_build_object('limited', false);
end $$;
grant execute on function public.page_stats(text, text, int) to authenticated;

/* ---------------------------- featured places ---------------------------- */

create table public.place_features (
  place_id text primary key references public.places (id) on delete cascade,
  featured_until timestamptz not null,
  set_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.place_features enable row level security;
-- Only the server functions below write it; everyone reads which places are featured now.
create view public.featured_places as select place_id, featured_until from public.place_features where featured_until > now();
grant select on public.featured_places to anon, authenticated;

create table public.feature_requests (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references public.places (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  note text check (char_length(note) <= 500),
  status text not null default 'open' check (status in ('open', 'done', 'declined')),
  created_at timestamptz not null default now()
);
alter table public.feature_requests enable row level security;
create policy feature_requests_mine on public.feature_requests for select using (owner_id = auth.uid() or public.is_admin());

-- The owner of a live place asks to have it featured (once while a request is open).
create or replace function public.request_place_feature(p_place text, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  if not exists (select 1 from places where id = p_place and owner_id = auth.uid() and status = 'live') then
    raise exception 'NOT_YOUR_LIVE_PLACE' using errcode = '42501';
  end if;
  select id into rid from feature_requests where place_id = p_place and status = 'open';
  if rid is not null then return rid; end if;
  insert into feature_requests (place_id, owner_id, note) values (p_place, auth.uid(), nullif(trim(p_note), '')) returning id into rid;
  return rid;
end $$;
grant execute on function public.request_place_feature(text, text) to authenticated;

-- Admins: feature a place for some days (0 stops it), closing its open request.
create or replace function public.admin_feature_place(p_place text, p_days int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_days <= 0 then
    delete from place_features where place_id = p_place;
  else
    insert into place_features (place_id, featured_until, set_by)
      values (p_place, now() + make_interval(days => least(p_days, 366)), auth.uid())
      on conflict (place_id) do update set featured_until = excluded.featured_until, set_by = excluded.set_by, updated_at = now();
    update feature_requests set status = 'done' where place_id = p_place and status = 'open';
  end if;
end $$;
grant execute on function public.admin_feature_place(text, int) to authenticated;

create or replace function public.admin_decline_feature(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update feature_requests set status = 'declined' where id = p_request;
end $$;
grant execute on function public.admin_decline_feature(uuid) to authenticated;

-- Admin list: open requests and places featured now.
create or replace function public.admin_featured_places()
returns table (place_id text, name text, region text, owner_name text, request_id uuid, note text, requested_at timestamptz, featured_until timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select p.id, p.name, p.region, pr.full_name, r.id, r.note, r.created_at, f.featured_until
    from places p
    left join feature_requests r on r.place_id = p.id and r.status = 'open'
    left join place_features f on f.place_id = p.id and f.featured_until > now()
    left join profiles pr on pr.id = p.owner_id
    where r.id is not null or f.place_id is not null
    order by r.created_at desc nulls last, f.featured_until;
end $$;
grant execute on function public.admin_featured_places() to authenticated;
