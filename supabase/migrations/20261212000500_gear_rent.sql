-- Owner (12 Dec 2026): a third choice in the Shop tab, "Rent equipment", under Sell photos and
-- Sell equipment. Same board as equipment for sale: an item is either for sale or for rent.
-- For rent, price_usd is the price per day. Renting is agreed with the owner on WhatsApp.
alter table public.gear_items add column if not exists deal text not null default 'sale' check (deal in ('sale', 'rent'));
grant select (deal) on public.gear_items to anon, authenticated;
grant insert (deal), update (deal) on public.gear_items to authenticated;
create index if not exists gear_items_deal_idx on public.gear_items (deal, created_at desc) where status in ('listed', 'sold') and not hidden;
