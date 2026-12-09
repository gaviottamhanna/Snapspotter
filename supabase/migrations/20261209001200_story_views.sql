-- Owner (9 Dec 2026): "i want to see who see my story".
-- Who watched each story: one row per story and person. The owner (and admins) can read the list;
-- people only add their own view. Rows go with the story.
create table public.pro_story_views (
  story_id uuid not null references public.pro_stories (id) on delete cascade,
  viewer_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key (story_id, viewer_id)
);
alter table public.pro_story_views enable row level security;
revoke all on public.pro_story_views from anon, authenticated;
grant select, insert on public.pro_story_views to authenticated;

create policy story_views_insert on public.pro_story_views for insert to authenticated
  with check (viewer_id = auth.uid() and exists (select 1 from pro_stories s where s.id = story_id and s.owner_id <> auth.uid()));
create policy story_views_select on public.pro_story_views for select to authenticated
  using (viewer_id = auth.uid() or public.is_admin()
         or exists (select 1 from pro_stories s where s.id = story_id and s.owner_id = auth.uid()));

-- Mark a story as seen by me (once; later views keep the first time). The owner's own views don't count.
create or replace function public.see_story(p_story uuid) returns void
language sql security invoker set search_path = public as $$
  insert into pro_story_views (story_id, viewer_id)
  select s.id, auth.uid() from pro_stories s where s.id = p_story and s.owner_id <> auth.uid()
  on conflict do nothing;
$$;
grant execute on function public.see_story(uuid) to authenticated;

-- The people who watched one of my stories, newest first, with their name and photo.
create or replace function public.story_viewers(p_story uuid)
returns table (viewer_id uuid, name text, avatar_url text, seen_at timestamptz)
language sql stable security definer set search_path = public as $$
  select v.viewer_id,
    coalesce(nullif(pr.full_name, ''), ph.name, cr.name, '—'),
    coalesce(ph.avatar_url, cr.avatar_url),
    v.seen_at
  from pro_story_views v
    join pro_stories s on s.id = v.story_id
    left join profiles pr on pr.id = v.viewer_id
    left join photographers ph on ph.owner_id = v.viewer_id
    left join creators cr on cr.owner_id = v.viewer_id
  where v.story_id = p_story and (s.owner_id = auth.uid() or public.is_admin())
  order by v.seen_at desc;
$$;
revoke execute on function public.story_viewers(uuid) from public, anon;
grant execute on function public.story_viewers(uuid) to authenticated;
