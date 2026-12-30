-- Owner, 30 Dec 2026: model pages show right away, no waiting for an admin.
-- "Let their account yftah normal w baaden eza fe shi ghalat b account mnshilo"
-- An admin can still remove a page (review_model with p_approve = false sets 'declined').
-- A removed page that its owner changes goes back to the admin as 'pending'.
create or replace function public.guard_model()
returns trigger language plpgsql set search_path to 'public'
as $function$
declare
  privileged boolean := public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin');
begin
  -- 18 or older: born this year minus 18 or earlier (a few months' doubt is fine; the admin checks too).
  if new.birth_year > extract(year from now())::int - 18 then
    raise exception 'MODEL_UNDER_18' using errcode = '23514';
  end if;
  if privileged then new.updated_at := now(); return new; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if tg_op = 'INSERT' then
    if not public.account_confirmed(auth.uid()) then
      raise exception 'MODEL_VERIFY: confirm your email or phone first' using errcode = '42501';
    end if;
    new.owner_id := auth.uid();
    new.status := 'published';
    new.created_at := now();
  else
    new.id := old.id;
    new.owner_id := old.owner_id;
    new.created_at := old.created_at;
    new.status := case when old.status = 'declined' then 'pending' else old.status end;
  end if;
  new.updated_at := now();
  return new;
end $function$;

-- Pages that were waiting are shown now.
update public.models set status = 'published' where status = 'pending';
