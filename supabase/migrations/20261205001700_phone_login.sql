-- Phone login (Section 9): an account made with an SMS or WhatsApp code has no auth email,
-- so the profile takes the email (and phone) the person typed in the sign-up form.
-- That email is contact info only; signing in by email needs an account made by email.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta_email text := lower(nullif(trim(new.raw_user_meta_data ->> 'email'), ''));
begin
  insert into public.profiles (id, email, full_name, country_code, phone)
  values (
    new.id,
    coalesce(nullif(new.email, ''), meta_email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(nullif(new.email, ''), meta_email, ''), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'country_code', '+961'),
    coalesce(new.raw_user_meta_data ->> 'phone', new.phone, '')
  )
  on conflict (id) do nothing;
  return new;
end $$;
