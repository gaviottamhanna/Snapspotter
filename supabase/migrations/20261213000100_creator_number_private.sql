-- Influencers keep their phone number private (owner, 13 Dec 2026).
CREATE OR REPLACE FUNCTION public.reveal_contact(p_kind text, p_id text, p_channel text DEFAULT 'whatsapp'::text)
 RETURNS TABLE(whatsapp text, instagram text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  owner uuid := public.page_owner(p_kind, p_id);
  today int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  if owner is distinct from auth.uid() and not public.is_admin() then
    if owner is not null and public.has_blocked(owner, auth.uid()) then
      raise exception 'BLOCKED' using errcode = '42501';
    end if;
    select count(distinct (page_kind, page_id)) into today from contact_events
      where user_id = auth.uid() and kind in ('whatsapp', 'instagram') and created_at > now() - interval '1 day'
        and (page_kind, page_id) <> (p_kind, p_id);
    if today >= 40 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
    perform log_contact(auth.uid(), p_kind, p_id, case when p_channel = 'instagram' then 'instagram' else 'whatsapp' end);
    insert into analytics_events (kind, page_kind, page_id, visitor)
      values (case when p_channel = 'instagram' then 'instagram' else 'whatsapp' end, p_kind, p_id, public.visitor_hash(auth.uid()));
  end if;
  -- Owner (13 Dec 2026): an influencer's WhatsApp number is private; only the influencer and admins see it.
  return query select case when p_kind = 'creator' and owner is distinct from auth.uid() and not public.is_admin() then null else c.whatsapp end,
    c.instagram from contacts c where c.page_kind = p_kind and c.page_id = p_id;
end $function$;
