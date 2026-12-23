-- Owner (23 Dec 2026): signing up with an email or phone that already has an account should say so
-- and send the person to Log in, instead of making them sign up twice.
-- Only confirmed accounts count, so an unfinished sign-up can be tried again.
create or replace function public.account_exists(p_email text, p_phone text)
 returns text language sql stable security definer set search_path to 'public'
as $$
  select case
    when nullif(trim(p_email), '') is not null and exists (
      select 1 from auth.users u where lower(u.email) = lower(trim(p_email)) and u.email_confirmed_at is not null and u.deleted_at is null)
      then 'email'
    when nullif(trim(p_phone), '') is not null and exists (
      select 1 from auth.users u where u.phone = ltrim(trim(p_phone), '+') and u.phone_confirmed_at is not null and u.deleted_at is null)
      then 'phone'
  end;
$$;
revoke all on function public.account_exists(text, text) from public;
grant execute on function public.account_exists(text, text) to anon, authenticated;
