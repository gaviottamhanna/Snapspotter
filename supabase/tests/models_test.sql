-- Models section rules (16 Dec 2026). Run after supabase_stubs.sql and all migrations on a throwaway database.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111','m@x.com'), ('22222222-2222-2222-2222-222222222222','v@x.com'), ('33333333-3333-3333-3333-333333333333','a@x.com');
insert into public.admins (user_id) values ('33333333-3333-3333-3333-333333333333');
grant select on public.models to postgres;
do $$
declare mid uuid; n text; ok boolean;
begin
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  set local role authenticated;
  -- under 18 refused
  begin
    insert into models (name, types, gender, birth_year, adult_confirmed, whatsapp) values ('Kid', '{fashion}', 'female', extract(year from now())::int - 15, true, '+96170123456');
    raise exception 'FAIL under 18 accepted';
  exception when sqlstate '23514' then raise notice 'ok: under 18 refused'; end;
  -- adult box required
  begin
    insert into models (name, types, gender, birth_year, adult_confirmed, whatsapp) values ('Lea', '{fashion}', 'female', 1998, false, '+96170123456');
    raise exception 'FAIL adult box';
  exception when check_violation then raise notice 'ok: 18+ box required'; end;
  insert into models (name, types, gender, birth_year, adult_confirmed, whatsapp) values ('Lea', '{fashion,food_hands}', 'female', 1998, true, '+96170123456') returning id into mid;
  select status into n from models where id = mid;
  if n <> 'pending' then raise exception 'FAIL status %', n; end if;
  raise notice 'ok: new model page waits for an admin';
  reset role;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  set local role authenticated;
  if exists (select 1 from models where id = mid) then raise exception 'FAIL others see pending'; end if;
  raise notice 'ok: pending page hidden from others';
  reset role;
  perform set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', true);
  set local role authenticated;
  perform review_model(mid, true);
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  set local role anon;
  if not exists (select 1 from models where id = mid and status = 'published') then raise exception 'FAIL anon cannot see published'; end if;
  raise notice 'ok: approved page is public';
  begin
    perform whatsapp from models where id = mid;
    raise exception 'FAIL anon read whatsapp';
  exception when insufficient_privilege then raise notice 'ok: number not readable'; end;
  reset role;
  perform set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
  set local role authenticated;
  n := model_contact(mid);
  if n <> '+96170123456' then raise exception 'FAIL contact'; end if;
  raise notice 'ok: contact gives the number';
  reset role;
  perform set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
  set local role authenticated;
  update models set about = 'hello' where id = mid;
  select status into n from models where id = mid;
  if n <> 'published' then raise exception 'FAIL text edit unpublished'; end if;
  update models set photos = '{https://x/y.jpg}' where id = mid;
  select status into n from models where id = mid;
  if n <> 'pending' then raise exception 'FAIL photo change stays published'; end if;
  raise notice 'ok: new photos wait for an admin again';
  reset role;
  raise notice 'MODELS PASSED';
end $$;
