-- Section 9 "Pre-filled pages": claiming a page needs a verified phone number (an SMS / WhatsApp
-- code, at sign-up or later from the claim screen) AND a verified ID, for every kind of page
-- (places too), then an admin approves. The earlier functions keep their work; these wrap them.

create or replace function public.phone_verified(uid uuid)
returns boolean language sql stable security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users u where u.id = uid and u.phone_confirmed_at is not null);
$$;
revoke execute on function public.phone_verified(uuid) from public, anon, authenticated;

alter function public.request_claim(text) rename to request_claim_base;
revoke execute on function public.request_claim_base(text) from public, anon, authenticated;

create or replace function public.request_claim(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  if not public.phone_verified(auth.uid()) then raise exception 'PHONE_NOT_VERIFIED' using errcode = '42501'; end if;
  perform public.request_claim_base(p_code);
end $$;
grant execute on function public.request_claim(text) to authenticated;

alter function public.admin_decide_claim(text, boolean) rename to admin_decide_claim_base;
revoke execute on function public.admin_decide_claim_base(text, boolean) from public, anon, authenticated;

create or replace function public.admin_decide_claim(p_code text, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  uid uuid;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select claim_requested_by into uid from page_invites where code = p_code;
  if p_approve and uid is not null then
    if not exists (select 1 from verifications v where v.user_id = uid and v.status = 'verified') then
      raise exception 'ID_NOT_VERIFIED';
    end if;
    if not public.phone_verified(uid) then raise exception 'PHONE_NOT_VERIFIED'; end if;
  end if;
  return public.admin_decide_claim_base(p_code, p_approve);
end $$;
grant execute on function public.admin_decide_claim(text, boolean) to authenticated;
