-- Owner (22 Dec 2026): "bady shel prices an mahalet ana bady nes tzid places". Posting a location is free:
-- no listing credit is needed. Credits people already bought stay in listing_credits untouched.
create or replace function public.charge_listing()
 returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  -- Only this trigger sets listing_paid; a sent listing counts as posted, free of charge.
  new.listing_paid := case when tg_op = 'UPDATE' then old.listing_paid else false end;
  if new.listing_paid or new.owner_id is null or new.status = 'draft' then return new; end if;
  new.listing_paid := true;
  return new;
end $$;
