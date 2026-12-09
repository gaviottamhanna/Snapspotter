-- Owner (9 Dec 2026): a place next to Explore with photography knowledge: tips, photo spots in
-- Lebanon and the world, international competitions, stories behind photos. Admins write them
-- (AI drafts, function story-draft); everyone reads the published ones.
create table public.stories (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'tip' check (kind in ('tip', 'place', 'competition', 'story', 'spotlight')),
  title_en text not null check (char_length(title_en) between 3 and 140),
  title_ar text not null check (char_length(title_ar) between 3 and 140),
  body_en text not null check (char_length(body_en) between 20 and 6000),
  body_ar text not null check (char_length(body_ar) between 20 and 6000),
  country text check (char_length(country) <= 60),
  cover_url text check (cover_url ~ '^https://'),
  cover_credit text check (char_length(cover_credit) <= 200),
  link_url text check (link_url ~ '^https://'),
  deadline date,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index stories_published_idx on public.stories (status, published_at desc);
alter table public.stories enable row level security;
revoke all on public.stories from anon, authenticated;
grant select on public.stories to anon, authenticated;
grant insert, update, delete on public.stories to authenticated;

create policy stories_select on public.stories for select using (status = 'published' or public.is_admin());
create policy stories_admin_insert on public.stories for insert to authenticated with check (public.is_admin());
create policy stories_admin_update on public.stories for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy stories_admin_delete on public.stories for delete to authenticated using (public.is_admin());

create or replace function public.stories_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if new.status = 'published' and (tg_op = 'INSERT' or old.status <> 'published') then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger stories_touch before insert or update on public.stories
  for each row execute function public.stories_touch();
