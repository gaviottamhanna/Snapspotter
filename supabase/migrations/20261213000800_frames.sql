-- Owner (13 Dec 2026): "nes le bada tshtry frames ykon ela matrah m5asas" — a Frames section in the
-- Shop tab. Frame shops and photographers list frames (photo, size, style, price); an admin
-- approves each frame before it shows; buyers reach the seller on WhatsApp (nothing paid in the app).
-- Frames use the equipment board (gear_items) with deal = 'frame'.
alter table public.gear_items drop constraint if exists gear_items_deal_check;
alter table public.gear_items add constraint gear_items_deal_check check (deal in ('sale', 'rent', 'frame'));
alter table public.gear_items drop constraint if exists gear_items_category_check;
alter table public.gear_items add constraint gear_items_category_check check (category in
  ('camera', 'lens', 'lighting', 'drone', 'tripod', 'audio', 'bag', 'accessory', 'other',
   'frame_wood', 'frame_metal', 'frame_classic', 'frame_modern', 'frame_printed', 'frame_other'));
alter table public.gear_items drop constraint if exists gear_items_status_check;
alter table public.gear_items add constraint gear_items_status_check check (status in ('pending', 'listed', 'sold', 'hidden'));
alter table public.gear_items add column if not exists size_text text check (char_length(size_text) <= 40);
grant select (size_text) on public.gear_items to anon, authenticated;
grant insert (size_text), update (size_text) on public.gear_items to authenticated;

-- A frame waits for an admin; the seller can't approve it themselves.
create or replace function public.guard_frame_approval() returns trigger
language plpgsql set search_path = public as $$
begin
  if public.is_admin() or current_user in ('service_role', 'postgres', 'supabase_admin') then return new; end if;
  if new.deal = 'frame' then
    if tg_op = 'INSERT' or old.deal <> 'frame' or old.status = 'pending' then
      new.status := 'pending';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.guard_frame_approval() from public, anon, authenticated;
-- Runs after t_gear_guard (names sort alphabetically), which sets status 'listed' on insert.
drop trigger if exists t_gear_zz_frame_approval on public.gear_items;
create trigger t_gear_zz_frame_approval before insert or update on public.gear_items
  for each row execute function public.guard_frame_approval();
