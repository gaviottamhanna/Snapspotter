-- Owner, 30 Dec 2026: "Keep the id bs eno ftah account bs mnsyr eno ybayn eno howi not verified account la yhot id"
-- Photographer and studio pages open right away when the owner sends them; the app shows
-- "Not verified" beside the name until SnapSpotter checks the owner's ID. Admins can still
-- take a page down (draft) or hide it.
create or replace function public.guard_pro_status()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  if public.is_admin() or auth.uid() is null then return new; end if; -- admin or service role
  if tg_op = 'INSERT' then
    if new.status in ('under_review', 'published') then new.status := 'published'; end if;
    new.views := 0;
  elsif new.status is distinct from old.status and new.status in ('under_review', 'published') then
    new.status := 'published';
  end if;
  if tg_op = 'UPDATE' then new.views := old.views; new.owner_id := old.owner_id; end if;
  return new;
end $function$;

-- An admin may approve without an ID check; the page then shows "Not verified" until the ID is checked.
create or replace function public.admin_review(what text, target text, approve boolean)
returns void language plpgsql security definer set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if what = 'photographer' then
    update photographers set status = case when approve then 'published'::pro_status else 'draft'::pro_status end where id = target;
  elsif what = 'studio' then
    update studios set status = case when approve then 'published'::pro_status else 'draft'::pro_status end where id = target;
  elsif what = 'location' then
    update places set status = case when approve then 'live'::listing_status else 'draft'::listing_status end,
      approved_at = case when approve then coalesce(approved_at, now()) else approved_at end
      where id = target;
  else
    raise exception 'Unknown kind %', what;
  end if;
end $function$;

-- Pages already waiting are opened now.
update public.photographers set status = 'published' where status = 'under_review';
update public.studios set status = 'published' where status = 'under_review';
