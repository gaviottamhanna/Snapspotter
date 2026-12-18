-- Hidden Gems → places (18 Dec 2026). Run after supabase_stubs.sql and all migrations on a throwaway database.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111','g@x.com'), ('33333333-3333-3333-3333-333333333333','a@x.com');
insert into public.admins (user_id) values ('33333333-3333-3333-3333-333333333333');
do $$
declare gid uuid; pid text; n int;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  set local role authenticated;
  begin
    insert into hidden_gems (title, location, description, photo_url, own_photo) values ('Secret cove', 'Near Batroun', 'A quiet rocky cove at sunset', 'https://x/p.jpg', true);
    raise exception 'FAIL gem without details accepted';
  exception when sqlstate 'P0001' then raise notice 'ok: details required'; end;
  insert into hidden_gems (title, region, location, description, photo_url, own_photo, how_to_get, best_time, entry, entry_fee)
    values ('Secret cove', 'Batroun', 'Near Batroun', 'A quiet rocky cove at sunset', 'https://x/p.jpg', true, 'Park by the church and walk 5 minutes down', 'Sunset', 'free', '5$') returning id into gid;
  if (select entry_fee from hidden_gems where id = gid) is not null then raise exception 'FAIL fee kept for free entry'; end if;
  raise notice 'ok: gem with details saved';
  begin
    perform admin_gem_to_place(gid, 'Secret cove', null, 'Nature', 'Batroun', null, null, 34.25, 35.65, null, null, null, 'free', null, null, null, null, null);
    raise exception 'FAIL non-admin made a place';
  exception when insufficient_privilege then raise notice 'ok: only admins make places'; end;
  reset role;
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  set local role authenticated;
  begin
    perform admin_gem_to_place(gid, 'Secret cove', null, 'Nature', 'Batroun', null, null, 34.25, 35.65, null, null, null, 'free', null, null, null, null, null);
    raise exception 'FAIL pending gem became a place';
  exception when sqlstate 'P0001' then raise notice 'ok: gem must be approved first'; end;
  perform admin_review_gem(gid, true, null);
  begin
    perform admin_gem_to_place(gid, 'Secret cove', null, 'Nature', 'Batroun', null, null, 48.0, 2.0, null, null, null, 'free', null, null, null, null, null);
    raise exception 'FAIL place outside Lebanon';
  exception when sqlstate '22023' then raise notice 'ok: location must be in Lebanon'; end;
  pid := admin_gem_to_place(gid, 'Secret cove', 'الخليج السري', 'Nature', 'Batroun', 'A quiet cove', null, 34.25, 35.65, 'Sunset', null, null, 'free', null, null, true, null, null);
  if not exists (select 1 from places where id = pid and status = 'live' and hidden_gem and owner_id is null) then raise exception 'FAIL place not live gem'; end if;
  select count(*) into n from place_photos where place_id = pid and author is not null;
  if n <> 1 then raise exception 'FAIL photo not copied'; end if;
  if (select place_id from hidden_gems where id = gid) <> pid then raise exception 'FAIL gem not linked'; end if;
  raise notice 'ok: gem is now a live place with its photo';
  if exists (select 1 from public_gems() where id = gid) then raise exception 'FAIL gem still in public list'; end if;
  raise notice 'ok: gem left the shared list';
  begin
    perform admin_gem_to_place(gid, 'Again', null, 'Nature', 'Batroun', null, null, 34.25, 35.65, null, null, null, 'free', null, null, null, null, null);
    raise exception 'FAIL made twice';
  exception when sqlstate 'P0001' then raise notice 'ok: only once'; end;
  reset role;
end $$;
select 'PASSED gem_places' ;
