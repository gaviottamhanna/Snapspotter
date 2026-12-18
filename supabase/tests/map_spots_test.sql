-- Tourist spots from the map → places (18 Dec 2026). Run after supabase_stubs.sql and all migrations on a throwaway database.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('51111111-1111-1111-1111-111111111111','u@x.com'), ('53333333-3333-3333-3333-333333333333','ad@x.com') on conflict do nothing;
insert into public.admins (user_id) values ('53333333-3333-3333-3333-333333333333') on conflict do nothing;
do $$
declare sid text; pid text; n int;
begin
  select id into sid from map_spots where name = 'Rashaya Palace' or name_ar = 'قلعة راشيا' limit 1;
  if sid is null then raise exception 'FAIL Rashaya spot missing'; end if;
  if (select count(*) from map_spots) < 300 then raise exception 'FAIL spots not seeded'; end if;
  raise notice 'ok: spots seeded';
  perform set_config('request.jwt.claim.sub', '51111111-1111-1111-1111-111111111111', true);
  set local role authenticated;
  if (select count(*) from map_spots) <> 0 then raise exception 'FAIL non-admin sees spots'; end if;
  begin
    perform admin_skip_spot(sid, true);
    raise exception 'FAIL non-admin skipped';
  exception when insufficient_privilege then raise notice 'ok: only admins'; end;
  reset role;
  perform set_config('request.jwt.claim.sub', '53333333-3333-3333-3333-333333333333', true);
  set local role authenticated;
  perform admin_skip_spot(sid, true);
  if (select status from map_spots where id = sid) <> 'skipped' then raise exception 'FAIL skip'; end if;
  perform admin_skip_spot(sid, false);
  raise notice 'ok: skip and undo';
  begin
    perform admin_spot_to_place(sid, 'Rashaya Citadel', 'قلعة راشيا', 'Heritage', 'Rashaya', null, null, 33.50, 35.84, null, null, null, 'free', null, null, null, null, null, null, null, null, null);
    raise exception 'FAIL place without photo';
  exception when sqlstate '22023' then raise notice 'ok: photo required'; end;
  pid := admin_spot_to_place(sid, 'Rashaya Citadel', 'قلعة راشيا', 'Heritage', 'Rashaya', 'Old citadel', null, 33.50, 35.84, null, null, null, 'free', null, null, true, null, null, 'https://x/r.jpg', 'https://x/r_t.jpg', 'u/r.jpg', 'Gaviotta');
  select count(*) into n from places p join place_photos f on f.place_id = p.id where p.id = pid and p.status = 'live' and f.author = 'Gaviotta' and f.moderation = 'ok';
  if n <> 1 then raise exception 'FAIL place/photo not made'; end if;
  if (select status from map_spots where id = sid) <> 'added' then raise exception 'FAIL spot not marked'; end if;
  raise notice 'ok: spot became a live place with its photo';
  begin
    perform admin_spot_to_place(sid, 'Again', null, 'Heritage', 'Rashaya', null, null, 33.50, 35.84, null, null, null, 'free', null, null, null, null, null, 'https://x/r.jpg', null, null, null);
    raise exception 'FAIL twice';
  exception when sqlstate 'P0001' then raise notice 'ok: only once'; end;
  reset role;
  raise notice 'map_spots PASSED';
end $$;
