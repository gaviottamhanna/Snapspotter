-- Owner (12 Dec 2026): when someone adds a place we already listed, they claim our listing (it becomes
-- theirs) instead of making a second copy. Every place nobody owns yet gets a claim code, so it can be
-- claimed (confirmed phone + verified ID + admin approval, as before).
insert into public.page_invites (page_kind, page_id)
select 'place', p.id from public.places p
where p.owner_id is null
on conflict (page_kind, page_id) do nothing;

-- New places an admin adds without an owner are claimable too.
create or replace function public.place_claimable_on_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is null then
    insert into page_invites (page_kind, page_id) values ('place', new.id) on conflict (page_kind, page_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists places_claimable_on_insert on public.places;
create trigger places_claimable_on_insert after insert on public.places
  for each row execute function public.place_claimable_on_insert();
