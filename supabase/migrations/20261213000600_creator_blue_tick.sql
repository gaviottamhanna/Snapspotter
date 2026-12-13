-- Owner (13 Dec 2026): influencers get a blue tick, free for the first 3 months, then $10 every month.
-- A ticked influencer shows at the top of the Influencers list.
--  * tick_until: the tick shows while it is in the future. A new influencer page gets 3 free months.
--  * Owners can't change it; admins can (e.g. a gift). The store (RevenueCat webhook, product
--    snapspotter_creator_tick, $10/month) extends it through apply_creator_tick.
alter table public.creators
  add column if not exists tick_until timestamptz,
  add column if not exists tick_source text check (tick_source in ('trial', 'paid', 'admin'));

-- Pages made before today get their 3 free months from now.
update public.creators set tick_until = now() + interval '3 months', tick_source = 'trial' where tick_until is null;

create or replace function public.creator_tick_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin') then
    if tg_op = 'INSERT' and new.tick_until is null then
      new.tick_until := now() + interval '3 months';
      new.tick_source := 'trial';
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.tick_until := now() + interval '3 months';
    new.tick_source := 'trial';
  else
    new.tick_until := old.tick_until;
    new.tick_source := old.tick_source;
  end if;
  return new;
end $$;
drop trigger if exists creators_tick_guard on public.creators;
create trigger creators_tick_guard before insert or update on public.creators
  for each row execute function public.creator_tick_guard();

-- Store events for the blue tick (called by the revenuecat-webhook Edge Function with the service key).
create or replace function public.apply_creator_tick(p_uid uuid, p_type text, p_expires_at timestamptz)
returns text language plpgsql security definer set search_path = public as $$
declare c creators;
begin
  select * into c from creators where owner_id = p_uid;
  if not found then return 'no_page'; end if;
  if p_type in ('INITIAL_PURCHASE', 'RENEWAL', 'UNCANCELLATION', 'PRODUCT_CHANGE', 'SUBSCRIPTION_EXTENDED') and p_expires_at is not null then
    update creators set tick_until = greatest(coalesce(tick_until, now()), p_expires_at), tick_source = 'paid' where id = c.id;
    return 'extended';
  elsif p_type = 'EXPIRATION' and c.tick_source = 'paid' then
    update creators set tick_until = least(coalesce(tick_until, now()), now()) where id = c.id;
    return 'ended';
  end if;
  return 'ignored';
end $$;
revoke execute on function public.apply_creator_tick(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_creator_tick(uuid, text, timestamptz) to service_role;
