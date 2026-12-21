-- Owner (21 Dec 2026): villas with their locations, for Snapspotter shooting locations.
-- Added to the admin-only "Places from the map" queue (map_spots, status 'new'): nothing is public.
-- Each one becomes a place only after the owner adds a photo she may use (owner's permission or
-- her own) and checks the exact pin; the coordinates below are the village centre.
insert into public.map_spots (id, name, name_ar, kind, suggested_type, region, lat, lng) values
  ('villa-amani-batroun', 'AMANI Batroun', 'أماني البترون', 'villa', 'Villa', 'Batroun', 34.21416, 35.69304),
  ('villa-maison-gres', 'Maison Grès', 'ميزون غري', 'villa', 'Villa', 'Batroun', 34.2381, 35.73657),
  ('villa-beit-colette', 'Beit Colette', 'بيت كوليت', 'villa', 'Villa', 'Chouf', 33.69419, 35.5812),
  ('villa-noqta', 'Noqta Private Villa', 'فيلا نقطة', 'villa', 'Villa', 'Chouf', 33.69549, 35.6522),
  ('villa-ivy', 'Villa Ivy', 'فيلا آيفي', 'villa', 'Villa', 'Aley', 33.7565, 35.5285),
  ('villa-beit-mona', 'Beit Mona', 'بيت منى', 'villa', 'Villa', 'Baabda', 33.82121, 35.70803),
  ('villa-beit-trad', 'Beit Trad', 'بيت طراد', 'villa', 'Villa', 'Keserwan', 34.03488, 35.69284),
  ('villa-chamoun-hasroun', 'Villa Chamoun Boutique Hotel', 'فيلا شمعون', 'villa', 'Villa', 'Bcharre', 34.24111, 35.98125),
  ('villa-beit-noun', 'Beit Noun', 'بيت نون', 'villa', 'Villa', 'Byblos', 34.14395, 35.78086),
  ('villa-bouyouti', 'Bouyouti', 'بيوتي', 'villa', 'Villa', 'Chouf', 33.6983, 35.59858),
  ('villa-clara', 'Villa Clara', 'فيلا كلارا', 'villa', 'Villa', 'Beirut', 33.8960, 35.5260),
  ('villa-scappa', 'Scappa Resort', 'سكابا', 'villa', 'Villa', 'Keserwan', 33.96515, 35.68563),
  ('villa-joie', 'Villa Joie', 'فيلا جوا', 'villa', 'Villa', 'Byblos', 34.08718, 35.70863),
  ('villa-la-guesthouses', 'LÀ Guesthouses', 'لا غيست هاوس', 'villa', 'Villa', 'Metn', 33.88663, 35.77502),
  ('villa-beit-el-hawr', 'Beit El Hawr', 'بيت الحور', 'villa', 'Villa', 'Bcharre', 34.25073, 36.00999)
on conflict (id) do nothing;
