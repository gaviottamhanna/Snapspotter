-- Section 9 "Reliability": Account → Send feedback / report a bug. Admins read them in Admin → Feedback.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(trim(message)) between 3 and 2000),
  app_version text check (char_length(app_version) <= 40),
  platform text check (char_length(platform) <= 60),
  language text check (char_length(language) <= 10),
  status text not null default 'new' check (status in ('new', 'done')),
  created_at timestamptz not null default now()
);
create index feedback_new_idx on public.feedback (status, created_at desc);
alter table public.feedback enable row level security;
create policy feedback_insert on public.feedback for insert to authenticated with check (user_id = auth.uid() and status = 'new');
create policy feedback_admin_read on public.feedback for select using (public.is_admin());
create policy feedback_admin_update on public.feedback for update using (public.is_admin()) with check (public.is_admin());
grant insert on public.feedback to authenticated;
grant select, update on public.feedback to authenticated;

-- At most 10 a day per account (against spam).
create or replace function public.feedback_limit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from feedback where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'FEEDBACK_LIMIT' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger feedback_limit before insert on public.feedback for each row execute function public.feedback_limit();

-- Admin list with the sender's name and email (so they can answer).
create or replace function public.admin_feedback(p_status text default 'new')
returns table (id uuid, kind text, message text, app_version text, platform text, language text, status text, created_at timestamptz, name text, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return query
    select f.id, f.kind, f.message, f.app_version, f.platform, f.language, f.status, f.created_at, p.full_name, u.email::text
    from feedback f
    left join profiles p on p.id = f.user_id
    left join auth.users u on u.id = f.user_id
    where p_status is null or f.status = p_status
    order by f.created_at desc
    limit 200;
end $$;
grant execute on function public.admin_feedback(text) to authenticated;
