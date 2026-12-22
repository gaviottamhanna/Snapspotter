-- Owner (22 Dec 2026): a green dot on "Admin dashboard" when something waits for an admin.
create or replace function public.admin_pending()
 returns integer language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then return 0; end if;
  return (select count(*) from photographers where status = 'under_review')
       + (select count(*) from studios where status = 'under_review')
       + (select count(*) from places where status = 'under_review')
       + (select count(*) from hidden_gems where status = 'pending')
       + (select count(*) from agencies where status = 'pending')
       + (select count(*) from models where status = 'pending')
       + (select count(*) from place_photo_submissions where status = 'pending')
       + (select count(*) from reports where status = 'open')
       + (select count(*) from verifications where status = 'pending')
       + (select count(*) from feature_requests where status = 'open')
       + (select count(*) from feedback where status = 'new');
end $$;
revoke all on function public.admin_pending() from public;
grant execute on function public.admin_pending() to authenticated;
