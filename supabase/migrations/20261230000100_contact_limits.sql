-- Stronger protection for WhatsApp numbers (owner, 30 Dec 2026: "edit it for security").
-- A person can see the numbers of at most 20 different pages a day and 10 an hour,
-- and a banned or suspended account cannot see numbers at all.

create or replace function public.reveal_contact(p_kind text, p_id text, p_channel text default 'whatsapp')
returns table(whatsapp text, instagram text)
language plpgsql security definer set search_path to 'public'
as $function$
declare
  owner uuid := public.page_owner(p_kind, p_id);
  today int;
  hour int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  if owner is distinct from auth.uid() and not public.is_admin() then
    if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
    if owner is not null and public.has_blocked(owner, auth.uid()) then
      raise exception 'BLOCKED' using errcode = '42501';
    end if;
    select count(distinct (page_kind, page_id)) filter (where created_at > now() - interval '1 day'),
           count(distinct (page_kind, page_id)) filter (where created_at > now() - interval '1 hour')
      into today, hour
      from contact_events
      where user_id = auth.uid() and kind in ('whatsapp', 'instagram') and created_at > now() - interval '1 day'
        and (page_kind, page_id) <> (p_kind, p_id);
    if today >= 20 or hour >= 10 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
    perform log_contact(auth.uid(), p_kind, p_id, case when p_channel = 'instagram' then 'instagram' else 'whatsapp' end);
    insert into analytics_events (kind, page_kind, page_id, visitor)
      values (case when p_channel = 'instagram' then 'instagram' else 'whatsapp' end, p_kind, p_id, public.visitor_hash(auth.uid()));
  end if;
  -- Owner (13 Dec 2026): an influencer's WhatsApp number is private; only the influencer and admins see it.
  return query select case when p_kind = 'creator' and owner is distinct from auth.uid() and not public.is_admin() then null else c.whatsapp end,
    c.instagram from contacts c where c.page_kind = p_kind and c.page_id = p_id;
end $function$;

create or replace function public.agency_contact(p_id uuid)
returns text language plpgsql security definer set search_path to 'public'
as $function$
declare
  a agencies%rowtype;
  today int;
  hour int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select * into a from agencies where id = p_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if a.owner_id = auth.uid() or public.is_admin() then return a.whatsapp; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if a.status <> 'published' or a.paused or not public.is_active_user(a.owner_id) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if public.has_blocked(a.owner_id, auth.uid()) then raise exception 'BLOCKED' using errcode = '42501'; end if;
  select count(distinct agency_id) filter (where created_at > now() - interval '1 day'),
         count(distinct agency_id) filter (where created_at > now() - interval '1 hour')
    into today, hour from agency_contact_events
    where user_id = auth.uid() and created_at > now() - interval '1 day' and agency_id <> p_id;
  if today >= 20 or hour >= 10 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
  insert into agency_contact_events (user_id, agency_id) values (auth.uid(), p_id);
  return a.whatsapp;
end $function$;

create or replace function public.gear_contact(p_item uuid)
returns text language plpgsql security definer set search_path to 'public'
as $function$
declare
  it gear_items%rowtype;
  today int;
  hour int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select * into it from gear_items where id = p_item;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if it.owner_id = auth.uid() or public.is_admin() then return it.whatsapp; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if it.status <> 'listed' or it.hidden or not public.is_active_user(it.owner_id) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if public.has_blocked(it.owner_id, auth.uid()) then raise exception 'BLOCKED' using errcode = '42501'; end if;
  select count(distinct item_id) filter (where created_at > now() - interval '1 day'),
         count(distinct item_id) filter (where created_at > now() - interval '1 hour')
    into today, hour from gear_contact_events
    where user_id = auth.uid() and created_at > now() - interval '1 day' and item_id <> p_item;
  if today >= 20 or hour >= 10 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
  insert into gear_contact_events (user_id, item_id) values (auth.uid(), p_item);
  return it.whatsapp;
end $function$;

create or replace function public.model_contact(p_id uuid)
returns text language plpgsql security definer set search_path to 'public'
as $function$
declare
  m models%rowtype;
  today int;
  hour int;
begin
  if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode = '42501'; end if;
  select * into m from models where id = p_id;
  if not found then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if m.owner_id = auth.uid() or public.is_admin() then return m.whatsapp; end if;
  if not public.is_active_user(auth.uid()) then raise exception 'ACCOUNT_SUSPENDED' using errcode = '42501'; end if;
  if m.status <> 'published' or m.paused or not public.is_active_user(m.owner_id) then raise exception 'NOT_FOUND' using errcode = 'P0002'; end if;
  if public.has_blocked(m.owner_id, auth.uid()) then raise exception 'BLOCKED' using errcode = '42501'; end if;
  select count(distinct model_id) filter (where created_at > now() - interval '1 day'),
         count(distinct model_id) filter (where created_at > now() - interval '1 hour')
    into today, hour from model_contact_events
    where user_id = auth.uid() and created_at > now() - interval '1 day' and model_id <> p_id;
  if today >= 20 or hour >= 10 then raise exception 'CONTACT_LIMIT' using errcode = '42501'; end if;
  insert into model_contact_events (user_id, model_id) values (auth.uid(), p_id);
  return m.whatsapp;
end $function$;
