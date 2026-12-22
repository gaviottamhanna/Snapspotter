-- Owner (22 Dec 2026): location details and filters (inspired by Peerspace). Owners set their own
-- prices ("trok prices ll nes"). Bookable locations (is_rental) vs free photography spots.
alter table public.places
  add column if not exists price_day numeric check (price_day is null or (price_day >= 0 and price_day < 100000)),
  add column if not exists styles text[] not null default '{}'
    check (styles <@ array['luxury','vintage','modern','minimalist','bohemian','rustic']::text[]),
  add column if not exists environment text check (environment in ('indoor','outdoor','both')),
  add column if not exists suitable_for text[] not null default '{}'
    check (suitable_for <@ array['bridal','fashion','product','lifestyle','reels','music_videos']::text[]),
  add column if not exists features text[] not null default '{}'
    check (features <@ array['natural_light','pool','sea_view','mountain_view','parking']::text[]),
  add column if not exists facilities text check (char_length(facilities) <= 300),
  add column if not exists facilities_ar text check (char_length(facilities_ar) <= 300);
