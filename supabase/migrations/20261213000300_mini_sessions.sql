-- Owner (13 Dec 2026): Mini sessions. A photographer or studio announces short sessions on a set day
-- ("Christmas mini session, 20 Dec, Zouk Mikael, $50, 15 minutes, 12 spots"). Clients book on WhatsApp
-- (bookings are not made in the app); the pro marks the spots taken.

create table public.mini_sessions (
  id uuid primary key default gen_random_uuid(),
  page_kind public.page_kind not null check (page_kind in ('photographer', 'studio')),
  page_id text not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 80),
  location text not null check (char_length(btrim(location)) between 2 and 120),
  session_date date not null,
  time_note text check (time_note is null or char_length(time_note) <= 40),
  duration_min int not null check (duration_min between 5 and 240),
  price_usd numeric check (price_usd is null or (price_usd >= 0 and price_usd <= 100000)),
  slots int not null check (slots between 1 and 100),
  slots_taken int not null default 0,
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slots_taken between 0 and slots)
);
create index mini_sessions_date_idx on public.mini_sessions (session_date);
create index mini_sessions_page_idx on public.mini_sessions (page_kind, page_id);

alter table public.mini_sessions enable row level security;

-- Everyone sees upcoming sessions of live pages; owners see all of theirs; admins everything.
create policy mini_sessions_select on public.mini_sessions for select
  using (
    owner_id = auth.uid() or public.is_admin()
    or (session_date >= (now() at time zone 'Asia/Beirut')::date and public.page_status(page_kind, page_id) = 'published')
  );
create policy mini_sessions_insert on public.mini_sessions for insert to authenticated
  with check (owner_id = auth.uid() and public.page_owner(page_kind::text, page_id) = auth.uid());
create policy mini_sessions_update on public.mini_sessions for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check ((owner_id = auth.uid() and public.page_owner(page_kind::text, page_id) = auth.uid()) or public.is_admin());
create policy mini_sessions_delete on public.mini_sessions for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

revoke all on public.mini_sessions from anon, authenticated;
grant select on public.mini_sessions to anon, authenticated;
grant insert, update, delete on public.mini_sessions to authenticated;

-- New sessions start today or later, at most 6 months ahead, and at most 10 upcoming per page.
create or replace function public.guard_mini_session()
returns trigger language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Beirut')::date;
begin
  if public.is_admin() or auth.uid() is null then new.updated_at := now(); return new; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if tg_op = 'UPDATE' then
    new.owner_id := old.owner_id; new.page_kind := old.page_kind; new.page_id := old.page_id;
  end if;
  if (tg_op = 'INSERT' or new.session_date is distinct from old.session_date)
     and (new.session_date < today or new.session_date > today + 183) then
    raise exception 'BAD_DATE' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' and (select count(*) from mini_sessions
      where page_kind = new.page_kind and page_id = new.page_id and session_date >= today) >= 10 then
    raise exception 'TOO_MANY_SESSIONS' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.guard_mini_session() from public, anon, authenticated;
create trigger mini_sessions_guard before insert or update on public.mini_sessions
  for each row execute function public.guard_mini_session();
