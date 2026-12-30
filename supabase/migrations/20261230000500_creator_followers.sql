-- Owner, 30 Dec 2026: influencers enter how many followers they have (Instagram and TikTok).
-- The number is what the influencer states; the app shows it as such.
alter table public.creators
  add column if not exists instagram_followers integer check (instagram_followers between 0 and 2000000000),
  add column if not exists tiktok_followers integer check (tiktok_followers between 0 and 2000000000);
