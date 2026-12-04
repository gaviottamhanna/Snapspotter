-- Checks the server-side business rules. Run after supabase_stubs.sql and the migrations.
-- Every check raises an exception on failure, so the run stops at the first broken rule.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'pro@test.lb', '{"full_name":"Pro","phone":"70123456"}'),
  ('00000000-0000-0000-0000-00000000000b', 'client@test.lb', '{"full_name":"Client"}'),
  ('00000000-0000-0000-0000-00000000000c', 'admin@test.lb', '{}');
insert into public.admins values ('00000000-0000-0000-0000-00000000000c');

create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); execute 'set role authenticated'; end $$;
create function pg_temp.expect_error(q text, needle text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm not ilike '%' || needle || '%' then raise exception 'expected "%", got "%"', needle, sqlerrm; end if;
    return;
  end;
  raise exception 'expected an error containing "%" for: %', needle, q;
end $$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not ok then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
set client_min_messages = notice;

-- profile created from sign-up metadata
select pg_temp.check((select full_name = 'Pro' and phone = '70123456' from profiles where email = 'pro@test.lb'), 'profile created on sign-up');

-- pro creates a page; cannot publish it alone
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into photographers (id, owner_id, name) values ('ph-a', '00000000-0000-0000-0000-00000000000a', 'Pro Photo');
select pg_temp.expect_error($$update photographers set status = 'published' where id = 'ph-a'$$, 'Only an admin');
update photographers set status = 'under_review' where id = 'ph-a';
select pg_temp.expect_error($$select start_trial('photographer', 'ph-a')$$, 'TRIAL_NOT_PUBLISHED');

-- 5 photos publish on Basic, the 6th is refused
insert into portfolio_photos (page_kind, page_id, url, published, position)
  select 'photographer', 'ph-a', 'u' || g, true, g from generate_series(1, 5) g;
select pg_temp.expect_error($$insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer','ph-a','u6',true,6)$$, 'PHOTO_LIMIT');
insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer', 'ph-a', 'u6', false, 6);
select pg_temp.expect_error($$update portfolio_photos set published = true where url = 'u6'$$, 'PHOTO_LIMIT');

-- another user cannot add photos to this page or read its subscription
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$insert into portfolio_photos (page_kind, page_id, url, published) values ('photographer','ph-a','x',false)$$, 'Not your page');
select pg_temp.check((select count(*) = 0 from subscriptions), 'others cannot read a subscription');
select pg_temp.check((select count(*) = 0 from photographers), 'unpublished page is hidden from others');
select pg_temp.expect_error($$select admin_review('photographer', 'ph-a', true)$$, 'Admins only');

-- admin publishes
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_review('photographer', 'ph-a', true);

-- trial: once per page, then 60 photos
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select start_trial('photographer', 'ph-a');
select pg_temp.expect_error($$select start_trial('photographer', 'ph-a')$$, 'TRIAL_USED');
update portfolio_photos set published = true where url = 'u6';
insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer', 'ph-a', 'u7', true, 7);
select pg_temp.check((select count(*) = 7 from portfolio_photos where published), 'trial allows more than 5 photos');
update subscriptions set plan = 'paid';  -- no update policy, so this changes nothing
reset role;
select pg_temp.check((select plan = 'trial' from subscriptions where page_id = 'ph-a'), 'owner cannot change own plan');

-- trial ends unpaid: first 5 stay published, rest become drafts
update subscriptions set trial_end = now() - interval '1 day' where page_id = 'ph-a';
select pg_temp.check(expire_subscriptions() = 1, 'expiry job found the ended trial');
select pg_temp.check((select count(*) = 5 from portfolio_photos where published), 'only 5 photos stay published');
select pg_temp.check((select bool_and(published) from portfolio_photos where position <= 5), 'the first 5 photos are the ones kept');
select pg_temp.check((select plan = 'basic' from subscriptions where page_id = 'ph-a'), 'plan back to basic');

-- private place: approximate for others, exact for the owner
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into places (id, owner_id, name, region, type, access, lat, lng, exact_location_visible, status)
  values ('loc-a', '00000000-0000-0000-0000-00000000000a', 'Villa', 'Chouf', 'Villa', 'private', 33.701234, 35.581234, false, 'live');
select pg_temp.check((select status = 'under_review' from places where id = 'loc-a'), 'new listing waits for review');
select pg_temp.check((select lat = 33.701234 from places_public where id = 'loc-a'), 'owner sees exact pin');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_review('location', 'loc-a', true);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) = 0 from places), 'others cannot read the exact coordinates table');
select pg_temp.check((select approximate and lat <> 33.701234 and abs(lat - 33.701234) < 0.01 and abs(lng - 35.581234) < 0.01
  from places_public where id = 'loc-a'), 'others see an approximate pin within about 1 km');
update places set hidden_gem = true where id = 'loc-a';  -- not visible to this user: changes nothing
reset role;
select pg_temp.check((select not hidden_gem from places where id = 'loc-a'), 'only admins choose Hidden Gems');

-- the owner pauses and resumes an approved listing
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update places set status = 'paused' where id = 'loc-a';
update places set status = 'live' where id = 'loc-a';
update places set hidden_gem = true where id = 'loc-a';
reset role;
select pg_temp.check((select status = 'live' and not hidden_gem from places where id = 'loc-a'), 'owner can pause/resume but not set Hidden Gem');

-- booking: client sends, owner offers, client confirms; messages only for participants
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into conversations (id, target_kind, target_id, context) values ('10000000-0000-0000-0000-000000000001', 'photographer', 'ph-a', 'Request: Portrait');
insert into booking_requests (id, kind, target_id, service_type, status, conversation_id)
  values ('20000000-0000-0000-0000-000000000001', 'photographer', 'ph-a', 'Portrait', 'confirmed', '10000000-0000-0000-0000-000000000001');
select pg_temp.check((select status = 'pending' and owner_id = '00000000-0000-0000-0000-00000000000a' and requester_name = 'Client'
  from booking_requests), 'request starts pending and reaches the page owner');
select pg_temp.expect_error($$update booking_requests set status = 'confirmed'$$, 'after receiving an offer');
insert into messages (conversation_id, text) values ('10000000-0000-0000-0000-000000000001', 'Hi!');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) = 1 from messages), 'page owner reads the message');
update booking_requests set offer = '{"price":150,"date":"Fri","includes":"2h"}';
select pg_temp.check((select status = 'offer_received' from booking_requests), 'sending an offer sets offer_received');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
update booking_requests set status = 'confirmed';
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) = 0 from messages), 'non-participants cannot read messages');
select pg_temp.expect_error($$insert into messages (conversation_id, text) values ('10000000-0000-0000-0000-000000000001', 'x')$$, 'row-level security');

-- storage: only your own folder
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into storage.objects (bucket_id, name) values ('portfolio', '00000000-0000-0000-0000-00000000000b/a.jpg');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name) values ('portfolio', '00000000-0000-0000-0000-00000000000a/a.jpg')$$, 'row-level security');
reset role;
-- store subscriptions (RevenueCat webhook → apply_store_event, service role only)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$select apply_store_event('00000000-0000-0000-0000-00000000000a', 'photographer', 'RENEWAL', 'NORMAL', now() + interval '30 days', 'APP_STORE', 'x')$$, 'permission denied');
reset role;
-- the app names a user's page 'ph-<user id>'; rename the test page to match
update photographers set id = 'ph-00000000-0000-0000-0000-00000000000a' where id = 'ph-a';
update subscriptions set page_id = 'ph-00000000-0000-0000-0000-00000000000a' where page_id = 'ph-a';
update portfolio_photos set page_id = 'ph-00000000-0000-0000-0000-00000000000a' where page_id = 'ph-a';
select pg_temp.check(apply_store_event('00000000-0000-0000-0000-00000000000a', 'photographer', 'INITIAL_PURCHASE', 'NORMAL', now() + interval '30 days', 'APP_STORE', 'photographer_monthly') = 'ok', 'purchase applied');
select pg_temp.check((select plan = 'paid' from subscriptions where page_id like 'ph-0%'), 'purchase makes the plan paid');
update portfolio_photos set published = true;
select pg_temp.check((select count(*) = 7 from portfolio_photos where published), 'paid plan publishes more than 5');
select apply_store_event('00000000-0000-0000-0000-00000000000a', 'photographer', 'BILLING_ISSUE', null, null, 'APP_STORE', 'photographer_monthly');
select pg_temp.check((select billing_issue and plan = 'paid' from subscriptions where page_id like 'ph-0%'), 'billing issue flagged, plan kept during grace period');
select apply_store_event('00000000-0000-0000-0000-00000000000a', 'photographer', 'EXPIRATION', null, now(), 'APP_STORE', 'photographer_monthly');
select pg_temp.check((select plan = 'basic' and not billing_issue from subscriptions where page_id like 'ph-0%'), 'expiry returns to basic');
select pg_temp.check((select count(*) = 5 from portfolio_photos where published), 'expiry keeps 5 published photos');
select pg_temp.check(apply_store_event('00000000-0000-0000-0000-00000000000b', 'studio', 'RENEWAL', 'NORMAL', now(), 'APP_STORE', 'x') = 'no page', 'event for a user without that page is ignored');

-- contact fields
select pg_temp.expect_error($$update places set whatsapp = '96101123456' where id = 'loc-a'$$, 'whatsapp_format');
select pg_temp.expect_error($$update places set instagram = 'Bad Name' where id = 'loc-a'$$, 'instagram_format');
update places set whatsapp = '96170123456', instagram = 'villa.chouf' where id = 'loc-a';
select pg_temp.check((select whatsapp = '96170123456' from places_public where id = 'loc-a'), 'whatsapp saved and readable');

-- notifications queued by triggers
select pg_temp.check((select count(*) >= 1 from notifications where kind = 'approved' and user_id = '00000000-0000-0000-0000-00000000000a'), 'approval notifies the page owner');
select pg_temp.check((select count(*) >= 1 from notifications where kind = 'message'), 'a message notifies the other person');
select pg_temp.check((select count(*) >= 1 from notifications where kind = 'inquiry'), 'an inquiry notifies the owner');
select pg_temp.check((select count(*) = 1 from notifications where kind = 'billing'), 'a billing issue notifies the owner');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) = 0 from notifications where user_id <> '00000000-0000-0000-0000-00000000000b'), 'people only see their own notifications');
select pg_temp.expect_error($$select notify('00000000-0000-0000-0000-00000000000a', 'message', '{}')$$, 'permission denied');
select register_push_token('ExponentPushToken[abc]', 'ios');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select register_push_token('ExponentPushToken[abc]', 'android');
reset role;
select pg_temp.check((select user_id = '00000000-0000-0000-0000-00000000000a' from push_tokens where token = 'ExponentPushToken[abc]'), 'a token moves to the account that registers it last');
select pg_temp.check((select (value)::int > 0 from app_settings where key = 'usd_lbp_rate'), 'LBP rate setting exists');

\echo ALL RULE TESTS PASSED
