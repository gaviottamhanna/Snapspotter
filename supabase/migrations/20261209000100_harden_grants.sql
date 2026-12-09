-- Security clean-up (9 Dec 2026), from Supabase's security advisor.
-- 1. Admin-only functions: people who are not signed in can no longer call them at all
--    (they already answered "Admins only"; now the request is refused before it runs).
-- 2. Trigger functions are only run by the database itself, never called from the app.
-- 3. Four helper functions get a fixed search_path.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, p.prorettype = 'trigger'::regtype as is_trigger
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (p.proname like 'admin\_%' or p.proname = 'page_stats' or p.prorettype = 'trigger'::regtype)
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    if f.is_trigger then
      execute format('revoke execute on function %s from authenticated', f.sig);
    else
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

alter function public.fuzz_coord(double precision, text) set search_path = public;
alter function public.request_page_kind(text) set search_path = public;
alter function public.touch_updated_at() set search_path = public;
alter function public.admin_or_server() set search_path = public;
