-- Section 9 "Pre-filled pages": a "This is my business – claim this page" button on unclaimed pages
-- (not only through the WhatsApp invite link). The button leads to the same claim screen:
-- confirmed phone + verified ID, then an admin approves (request_claim / admin_decide_claim).

-- Which pages can be claimed: made by an admin (they have an invite) and nobody owns them yet.
create or replace view public.claimable_pages with (security_barrier = true) as
  select i.page_kind, i.page_id
  from public.page_invites i
  where public.page_owner(i.page_kind, i.page_id) is null;
-- The view reads page_invites (admins only) as its owner, but shows just kind and id.
grant select on public.claimable_pages to anon, authenticated;

-- The claim code of an unclaimed page. Knowing it doesn't give the page: the claim still needs a
-- confirmed phone, a verified ID and an admin's approval.
create or replace function public.claim_code_for_page(p_kind text, p_id text)
returns text language plpgsql stable security definer set search_path = public as $$
declare c text;
begin
  select code into c from page_invites where page_kind = p_kind and page_id = p_id;
  if c is null or public.page_owner(p_kind, p_id) is not null then raise exception 'NOT_CLAIMABLE'; end if;
  return c;
end $$;
grant execute on function public.claim_code_for_page(text, text) to anon, authenticated;
