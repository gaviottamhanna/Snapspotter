-- Owner's decision (9 Dec 2026, PLAN.md end): photographer jobs and protected photo sales.
-- Nothing is paid inside the app: people contact each other on WhatsApp, like bookings.

/* ------------------------------------------------------------------ jobs */

create table public.job_posts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  page_kind public.page_kind not null,
  page_id text not null,
  role text not null default 'photographer' check (role in ('photographer', 'videographer', 'assistant', 'editor', 'other')),
  title text not null check (char_length(title) between 3 and 100),
  details text check (char_length(details) <= 2000),
  region text check (char_length(region) <= 60),
  shoot_date date,
  pay text check (char_length(pay) <= 60),
  status text not null default 'open' check (status in ('open', 'closed')),
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_posts_open_idx on public.job_posts (status, created_at desc);
alter table public.job_posts enable row level security;

create policy job_posts_select on public.job_posts for select using (
  owner_id = auth.uid() or public.is_admin()
  or (status = 'open' and expires_at > now()
      and public.page_status(page_kind, page_id) = 'published'
      and public.is_active_user(owner_id))
);
create policy job_posts_insert on public.job_posts for insert to authenticated with check (
  owner_id = auth.uid() and public.page_owner(page_kind::text, page_id) = auth.uid()
);
create policy job_posts_update on public.job_posts for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy job_posts_delete on public.job_posts for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

create trigger job_posts_active before insert or update on public.job_posts
  for each row execute function public.require_active();
create trigger job_posts_rate before insert on public.job_posts
  for each row execute function public.rate_limit('owner_id', '10', '1 day');
create trigger job_posts_touch before update on public.job_posts
  for each row execute function public.touch_updated_at();

/* ----------------------------------------------------------- photo sales */

-- Only a paid plan can sell; the free trial does not count (owner: "ما بتكون free").
create or replace function public.can_sell(kind public.page_kind, pid text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from subscriptions s
    where s.page_kind = kind and s.page_id = pid and s.plan = 'paid'
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;
grant execute on function public.can_sell(public.page_kind, text) to authenticated, service_role;
revoke execute on function public.can_sell(public.page_kind, text) from public, anon;

create table public.sale_photos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  page_kind public.page_kind not null,
  page_id text not null,
  title text check (char_length(title) <= 100),
  price_usd numeric(10, 2) check (price_usd > 0 and price_usd <= 10000),
  -- Private files (bucket sale-originals): the full photo and a smaller copy the preview is made from.
  original_path text not null,
  source_path text not null,
  -- Set by the server only (function make-sale-preview).
  preview_url text,
  original_sha256 text,
  status text not null default 'processing' check (status in ('processing', 'listed', 'hidden', 'sold')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sale_photos_listed_idx on public.sale_photos (status, created_at desc);
alter table public.sale_photos enable row level security;

create policy sale_photos_select on public.sale_photos for select using (
  owner_id = auth.uid() or public.is_admin()
  or (status in ('listed', 'sold') and preview_url is not null
      and public.page_status(page_kind, page_id) = 'published'
      and public.is_active_user(owner_id))
);
create policy sale_photos_insert on public.sale_photos for insert to authenticated with check (
  owner_id = auth.uid()
  and public.page_owner(page_kind::text, page_id) = auth.uid()
  and public.can_sell(page_kind, page_id)
  and split_part(original_path, '/', 1) = auth.uid()::text
  and split_part(source_path, '/', 1) = auth.uid()::text
);
create policy sale_photos_update on public.sale_photos for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
create policy sale_photos_delete on public.sale_photos for delete to authenticated
  using (owner_id = auth.uid() or public.is_admin());

-- The app can't fake a preview, a fingerprint or a listing: those come from the server.
create or replace function public.guard_sale_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.admin_or_server() then return new; end if;
  if tg_op = 'INSERT' then
    new.preview_url := null;
    new.original_sha256 := null;
    new.status := 'processing';
    return new;
  end if;
  new.owner_id := old.owner_id;
  new.page_kind := old.page_kind;
  new.page_id := old.page_id;
  new.original_path := old.original_path;
  new.source_path := old.source_path;
  new.preview_url := old.preview_url;
  new.original_sha256 := old.original_sha256;
  new.created_at := old.created_at;
  if old.status = 'processing' then new.status := 'processing'; end if;
  if new.status = 'processing' and old.status <> 'processing' then new.status := old.status; end if;
  -- Listing again needs a paid plan that is still running.
  if new.status = 'listed' and old.status <> 'listed' and not public.can_sell(new.page_kind, new.page_id) then
    raise exception 'SELL_NEEDS_PLAN' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.guard_sale_photo() from public, anon, authenticated;
create trigger sale_photos_guard before insert or update on public.sale_photos
  for each row execute function public.guard_sale_photo();
create trigger sale_photos_active before insert or update on public.sale_photos
  for each row execute function public.require_active();
create trigger sale_photos_rate before insert on public.sale_photos
  for each row execute function public.rate_limit('owner_id', '50', '1 day');
create trigger sale_photos_touch before update on public.sale_photos
  for each row execute function public.touch_updated_at();

-- Someone took a screenshot of a photo for sale (iPhone can't block it, only tell us).
create table public.sale_screenshots (
  id bigint generated always as identity primary key,
  photo_id uuid not null references public.sale_photos (id) on delete cascade,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  platform text check (char_length(platform) <= 20),
  created_at timestamptz not null default now()
);
alter table public.sale_screenshots enable row level security;
create policy sale_screenshots_insert on public.sale_screenshots for insert to authenticated
  with check (user_id = auth.uid());
create policy sale_screenshots_select on public.sale_screenshots for select using (
  public.is_admin() or exists (select 1 from sale_photos p where p.id = photo_id and p.owner_id = auth.uid())
);
create trigger sale_screenshots_rate before insert on public.sale_screenshots
  for each row execute function public.rate_limit('user_id', '30', '1 hour');

create or replace function public.notify_sale_screenshot() returns trigger
language plpgsql security definer set search_path = public as $$
declare p sale_photos;
begin
  select * into p from sale_photos where id = new.photo_id;
  if p.owner_id is not null and p.owner_id is distinct from new.user_id then
    perform public.notify(p.owner_id, 'sale_screenshot', jsonb_build_object('title', coalesce(p.title, ''), 'photo_id', p.id));
  end if;
  return new;
end $$;
revoke execute on function public.notify_sale_screenshot() from public, anon, authenticated;
create trigger sale_screenshots_notify after insert on public.sale_screenshots
  for each row execute function public.notify_sale_screenshot();

/* --------------------------------------------------------------- storage */

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('sale-originals', 'sale-originals', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
  ('sale-previews', 'sale-previews', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- Originals: only the owner (and admins) can touch them. Never public.
create policy "sale originals: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'sale-originals' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "sale originals: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'sale-originals' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "sale originals: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'sale-originals' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
-- Previews (with the mark) are written by the server only; anyone may view them.
create policy "sale previews: read" on storage.objects for select
  using (bucket_id = 'sale-previews');
