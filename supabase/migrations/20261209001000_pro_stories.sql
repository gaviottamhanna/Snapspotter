-- Owner (9 Dec 2026): "Can we add like Instagram instant or people can post stories??" → "Yess".
-- Stories like Instagram: photographers, studios and influencers post a photo that disappears
-- after 24 hours. They show as circles at the top of Explore; a tap opens the page (WhatsApp).
-- Posting per day depends on the plan; anyone signed in can report a story (3 reports hide it).

create table public.pro_stories (
  id uuid primary key default gen_random_uuid(),
  page_kind text not null check (page_kind in ('photographer', 'studio', 'creator')),
  page_id text not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  thumb_url text check (thumb_url ~ '^https://'),
  caption text check (char_length(caption) <= 200),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index pro_stories_live_idx on public.pro_stories (expires_at desc);
create index pro_stories_page_idx on public.pro_stories (page_kind, page_id, created_at);
alter table public.pro_stories enable row level security;
revoke all on public.pro_stories from anon, authenticated;
grant select on public.pro_stories to anon, authenticated;
grant insert, delete on public.pro_stories to authenticated;

-- Whether the page itself can be shown to everyone.
create or replace function public.story_page_visible(p_kind text, p_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select case p_kind
    when 'photographer' then exists (select 1 from photographers where id = p_id and status = 'published' and not hidden and public.is_active_user(owner_id))
    when 'studio' then exists (select 1 from studios where id = p_id and status = 'published' and not hidden and public.is_active_user(owner_id))
    when 'creator' then exists (select 1 from creators where id = p_id and not hidden and public.is_active_user(owner_id))
    else false
  end;
$$;

create policy pro_stories_read on public.pro_stories for select using (
  (expires_at > now() and not hidden and public.story_page_visible(page_kind, page_id))
  or owner_id = auth.uid() or public.is_admin());
create policy pro_stories_insert on public.pro_stories for insert to authenticated
  with check (owner_id = auth.uid() and public.page_owner(page_kind, page_id) = auth.uid());
create policy pro_stories_delete on public.pro_stories for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- Stories per day: free months 1, no plan 1, Starter 3, Plus 5, Premium 10, SnapSpotter's own pages 20.
-- Influencers have no plans: 3 a day.
create or replace function public.story_limit(p_kind text, p_id text)
returns int language sql stable security definer set search_path = public as $$
  select case
    when p_kind = 'creator' then 3
    else coalesce((
      select case
        when s.plan = 'paid' and s.tier = 'house' then 20
        when s.plan = 'paid' then case coalesce(s.tier, 'starter') when 'premium' then 10 when 'plus' then 5 else 3 end
        else 1
      end
      from subscriptions s where s.page_kind::text = p_kind and s.page_id = p_id), 1)
  end;
$$;
grant execute on function public.story_limit(text, text) to anon, authenticated;

-- Runs as the caller (not security definer) so current_user tells users from the server.
create or replace function public.guard_pro_story() returns trigger
language plpgsql set search_path = public as $$
declare
  used int;
  lim int;
begin
  if public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin') then return new; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'Account not active' using errcode = '42501'; end if;
  new.owner_id := auth.uid();
  new.hidden := false;
  new.created_at := now();
  new.expires_at := now() + interval '24 hours';
  perform pg_advisory_xact_lock(hashtext('stories:' || new.page_kind || ':' || new.page_id));
  select count(*) into used from pro_stories
    where page_kind = new.page_kind and page_id = new.page_id and created_at > now() - interval '24 hours';
  lim := public.story_limit(new.page_kind, new.page_id);
  if used >= lim then
    raise exception 'STORY_LIMIT: this page can post % stories a day', lim using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger t_pro_story_guard before insert on public.pro_stories
  for each row execute function public.guard_pro_story();

-- The circles at the top of Explore: one row per page with a live story, newest first.
create or replace function public.live_story_pages()
returns table (page_kind text, page_id text, name text, avatar_url text, stories int, latest timestamptz)
language sql stable set search_path = public as $$
  select s.page_kind, s.page_id,
    coalesce(p.name, st.name, c.name, '') as name,
    coalesce(p.avatar_url, c.avatar_url,
      (select thumb_url from pro_stories x where x.page_kind = s.page_kind and x.page_id = s.page_id order by created_at desc limit 1)) as avatar_url,
    count(*)::int, max(s.created_at)
  from pro_stories s
    left join photographers p on s.page_kind = 'photographer' and p.id = s.page_id
    left join studios st on s.page_kind = 'studio' and st.id = s.page_id
    left join creators c on s.page_kind = 'creator' and c.id = s.page_id
  where s.expires_at > now() and not s.hidden
  group by s.page_kind, s.page_id, p.name, st.name, c.name, p.avatar_url, c.avatar_url
  order by max(s.created_at) desc
  limit 60;
$$;
grant execute on function public.live_story_pages() to anon, authenticated;

-- Old rows are removed a day after they end (the photo files stay in the owner's folder).
create or replace function public.clean_pro_stories() returns void
language sql security definer set search_path = public as $$
  delete from pro_stories where expires_at < now() - interval '1 day';
$$;
revoke execute on function public.clean_pro_stories() from public, anon, authenticated;
do $$ begin
  perform cron.schedule('clean-pro-stories', '20 * * * *', 'select public.clean_pro_stories()');
exception when others then null; -- no pg_cron in local tests
end $$;

/* ---------------------------- reports ---------------------------- */

alter table public.reports drop constraint if exists reports_target_kind_check;
alter table public.reports add constraint reports_target_kind_check check (target_kind in
  ('photographer', 'studio', 'creator', 'place', 'review', 'message', 'conversation', 'photo', 'user', 'story'));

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
    else r := false;
  end case;
  return coalesce(r, false);
end $$;
revoke execute on function public.report_target_hidden(text, text) from public, anon, authenticated;
