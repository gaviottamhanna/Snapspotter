-- Checks the server-side business rules. Run after supabase_stubs.sql and the migrations.
-- Every check raises an exception on failure, so the run stops at the first broken rule.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- These accounts joined 3 months ago, so their free months are over (Basic rules apply).
insert into auth.users (id, email, raw_user_meta_data, created_at) values
  ('00000000-0000-0000-0000-00000000000a', 'pro@test.lb', '{"full_name":"Pro","phone":"70123456"}', now() - interval '3 months'),
  ('00000000-0000-0000-0000-00000000000b', 'client@test.lb', '{"full_name":"Client"}', now() - interval '3 months'),
  ('00000000-0000-0000-0000-00000000000c', 'admin@test.lb', '{}', now() - interval '3 months');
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
select pg_temp.expect_error($$select start_trial('photographer', 'ph-a')$$, 'TRIAL_USED');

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

-- admin publishes, but only once the owner's ID is verified
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error($$select admin_review('photographer', 'ph-a', true)$$, 'ID_NOT_VERIFIED');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select submit_verification('00000000-0000-0000-0000-00000000000a/f.jpg', '00000000-0000-0000-0000-00000000000a/b.jpg', '00000000-0000-0000-0000-00000000000a/s.jpg');
select pg_temp.check((select status = 'pending' from verifications), 'ID submitted for review');
select pg_temp.expect_error($$select submit_verification('someone-else/f.jpg', 'x/b.jpg', 'x/s.jpg')$$, 'own folder');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) = 0 from verifications), 'others cannot see a verification');
select pg_temp.expect_error($$select admin_decide_verification('00000000-0000-0000-0000-00000000000a', true)$$, 'Admins only');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error($$select admin_decide_verification('00000000-0000-0000-0000-00000000000a', false)$$, 'reason');
select pg_temp.check(array_length(admin_decide_verification('00000000-0000-0000-0000-00000000000a', true), 1) = 3, 'approval returns the 3 files to delete');
select pg_temp.check((select status = 'verified' and front_path is null and back_path is null and selfie_path is null
  and decided_by = '00000000-0000-0000-0000-00000000000c' and decided_at is not null from verifications), 'verified: files forgotten, decision kept');
select admin_review('photographer', 'ph-a', true);

-- free months (set here by hand: this account is older): 5 photos and 1 reel (owner, 9 Dec 2026)
reset role;
update subscriptions set plan = 'trial', trial_used = true, trial_start = now(), trial_end = now() + interval '1 month' where page_id = 'ph-a';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select (start_trial('photographer', 'ph-a')).plan = 'trial'), 'start_trial just reports the free months');
select pg_temp.expect_error($$update portfolio_photos set published = true where url = 'u6'$$, 'PHOTO_LIMIT');
select pg_temp.expect_error($$insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer', 'ph-a', 'u7', true, 7)$$, 'PHOTO_LIMIT');
insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer', 'ph-a', 'u7', false, 7);
select pg_temp.check((select count(*) = 5 from portfolio_photos where published), 'the free months show 5 photos, the rest stay drafts');
select pg_temp.check((select photos = 5 and reels = 1 and not top from plan_limits('photographer', 'trial', null)), 'free months: 5 photos and 1 reel');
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
insert into listing_credits (user_id, credits) values ('00000000-0000-0000-0000-00000000000a', 1);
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
-- contact details: only through reveal_contact
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$insert into contacts (page_kind, page_id, whatsapp) values ('place', 'loc-a', '96101123456')$$, 'whatsapp_check');
insert into contacts (page_kind, page_id, whatsapp, instagram) values ('place', 'loc-a', '96170123456', 'villa.chouf');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$insert into contacts (page_kind, page_id, whatsapp) values ('studio', 'loc-a', '96170123456')$$, 'Not your page');
select pg_temp.check((select count(*) = 0 from contacts), 'nobody else reads contact rows');
select pg_temp.check((select has_whatsapp and has_instagram from contact_flags where page_id = 'loc-a'), 'others see that WhatsApp exists');
select pg_temp.check(not can_review('place', 'loc-a'), 'no review before contacting');
select pg_temp.check((select whatsapp = '96170123456' from reveal_contact('place', 'loc-a')), 'signed-in user gets the number');
select pg_temp.check((select count(*) = 1 from contact_events where page_id = 'loc-a' and kind = 'whatsapp'), 'the WhatsApp tap is logged');
reset role;
select pg_temp.as_user('');
select pg_temp.expect_error($$select * from reveal_contact('place', 'loc-a')$$, 'SIGN_IN_REQUIRED');
reset role;

-- reviews
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check(can_review('place', 'loc-a'), 'contact makes a review possible');
insert into reviews (page_kind, page_id, rating, text) values ('place', 'loc-a', 4, 'Lovely light');
select pg_temp.expect_error($$insert into reviews (page_kind, page_id, rating) values ('place', 'loc-a', 5)$$, 'duplicate');
update reviews set rating = 5, text = 'Even better' where page_id = 'loc-a';
select pg_temp.expect_error($$update reviews set reply = 'thanks' where page_id = 'loc-a'$$, 'Only the rating');
select pg_temp.expect_error($$insert into reviews (page_kind, page_id, rating) values ('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 3)$$, 'REVIEW_NOT_ALLOWED');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update reviews set reply = 'Thank you!' where page_id = 'loc-a';
select pg_temp.expect_error($$update reviews set reply = 'again' where page_id = 'loc-a'$$, 'REPLY_EXISTS');
select pg_temp.expect_error($$update reviews set hidden = true where page_id = 'loc-a'$$, 'REPLY_EXISTS');
reset role;
select pg_temp.check((select average = 5 and count = 1 from review_stats where page_id = 'loc-a'), 'average and count');

-- blocks
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into blocks (blocked) values ('00000000-0000-0000-0000-00000000000b');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select * from reveal_contact('place', 'loc-a')$$, 'BLOCKED');
select pg_temp.expect_error($$insert into messages (conversation_id, text) values ('10000000-0000-0000-0000-000000000001', 'hi')$$, 'BLOCKED');
select pg_temp.expect_error($$insert into conversations (target_kind, target_id) values ('place', 'loc-a')$$, 'BLOCKED');
reset role;
delete from blocks;

-- reports: 3 different people hide content; admins act
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'd@test.lb'), ('00000000-0000-0000-0000-00000000000e', 'e@test.lb');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into reports (target_kind, target_id, reason) values ('place', 'loc-a', 'scam');
select pg_temp.expect_error($$insert into reports (target_kind, target_id, reason) values ('place', 'loc-a', 'other')$$, 'duplicate');
select pg_temp.check((select target_user = '00000000-0000-0000-0000-00000000000a' from reports), 'report knows who is responsible');
reset role;
select pg_temp.check((select count(*) >= 1 from notifications where kind = 'admin' and user_id = '00000000-0000-0000-0000-00000000000c'), 'admins are notified of reports');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into reports (target_kind, target_id, reason, note) values ('place', 'loc-a', 'wrong_location', 'Not here');
reset role;
select pg_temp.check((select not hidden from places where id = 'loc-a'), 'two reports do not hide');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
insert into reports (target_kind, target_id, reason) values ('place', 'loc-a', 'scam');
select pg_temp.check((select count(*) = 0 from places_public where id = 'loc-a'), 'three reports hide the place from others');
select pg_temp.expect_error($$select admin_moderate((select id from reports limit 1), 'dismiss')$$, 'Admins only');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) = 1 from places_public where id = 'loc-a'), 'the owner still sees a hidden place');
select pg_temp.expect_error($$update places set hidden = false where id = 'loc-a'$$, 'Only an admin');
select pg_temp.expect_error($$update profiles set account_status = 'warned' where id = auth.uid()$$, 'Only an admin');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_moderate((select id from reports where reporter_id = '00000000-0000-0000-0000-00000000000b'), 'dismiss');
select pg_temp.check((select not hidden from places where id = 'loc-a'), 'dismissing unhides');
select pg_temp.check((select count(*) = 0 from reports where status = 'open'), 'all reports about it are closed');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into reviews (page_kind, page_id, rating) select 'place', 'loc-a', 1 where false; -- d never contacted
insert into reports (target_kind, target_id, reason) values ('review', (select id::text from reviews limit 1), 'harassment');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_moderate((select id from reports where target_kind = 'review'), 'suspend', 7);
reset role;
select pg_temp.check((select account_status = 'suspended' and suspended_until > now() from profiles where id = '00000000-0000-0000-0000-00000000000b'), 'review author suspended');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$insert into messages (conversation_id, text) values ('10000000-0000-0000-0000-000000000001', 'hi')$$, 'ACCOUNT_SUSPENDED');
reset role;
select pg_temp.check((select count(*) = 0 from review_stats where page_id = 'loc-a'), 'a suspended author''s reviews stop counting');
update profiles set account_status = 'active', suspended_until = null where id = '00000000-0000-0000-0000-00000000000b';

-- analytics: counts without personal data
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select track('view', 'place', 'loc-a', 'search', 'Villa Chouf', 'Chouf');
select track('view', 'place', 'loc-a', 'map');
select pg_temp.expect_error($$select page_stats('place', 'loc-a', 30)$$, 'Not your page');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select track('view', 'place', 'loc-a'); -- the owner's own view does not count
select pg_temp.check((select (s->>'views')::int = 2 and (s->>'visitors')::int = 1 and (s->>'whatsapp')::int = 1
  and s->'terms'->0->>'term' = 'villa chouf' from page_stats('place', 'loc-a', 30) s), 'page statistics');
reset role;
select pg_temp.check((select count(*) = 0 from analytics_events where visitor ~ '0000'), 'visitor ids are hashed');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select (a->>'users')::int >= 3 and (a->>'whatsapp_taps')::int = 1 from admin_analytics(30) a), 'admin analytics');
reset role;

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

-- unclaimed pages, invites and claims
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000f', 'claimer@test.lb', now(), '{"full_name":"Claimer"}');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select admin_create_page('photographer', 'X', 'Beirut')$$, 'Admins only');
reset role;
-- the service role (import script) may create pages
set request.jwt.claims = '{"role":"service_role"}';
select pg_temp.check((select count(*) = 1 from admin_create_page('place', 'Imported spot', 'Batroun', null, null, 'Beach')), 'the import script can create pages');
reset request.jwt.claims;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
create temp table new_page as select * from admin_create_page('photographer', 'Lens of Tyre', 'Tyre', '@tyre.lens', '96170111222');
grant select on new_page to authenticated;
select admin_add_page_photo('photographer', (select page_id from new_page), 'https://x/p1.jpg', null, 'c/p1.jpg', 0);
select pg_temp.check((select status = 'unclaimed' and whatsapp = '96170111222' and instagram = 'tyre.lens' from admin_pages() a where a.page_id = (select page_id from new_page)), 'admin creates an unclaimed page');
select admin_mark_invited((select code from new_page));
select pg_temp.check((select status = 'invited' from admin_pages() a where a.page_id = (select page_id from new_page)), 'invite sent is tracked');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) = 1 from photographers where id = (select page_id from new_page)), 'an unclaimed page is public');
select pg_temp.check((select whatsapp is null and instagram = 'tyre.lens' from reveal_contact('photographer', (select page_id from new_page), 'instagram')), 'an unclaimed page shows no WhatsApp');
select pg_temp.check((select not can_review('photographer', (select page_id from new_page))), 'an unclaimed page cannot be reviewed');
select pg_temp.check((select name = 'Lens of Tyre' and not claimed from open_invite((select code from new_page))), 'invite link opens the page');
select pg_temp.check((select count(*) = 0 from page_invites), 'only admins see invites');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
select pg_temp.expect_error($$select request_claim((select code from new_page))$$, 'PHONE_NOT_VERIFIED');
reset role;
-- both confirmed their phone with an SMS / WhatsApp code
update auth.users set phone = '+96170000001', phone_confirmed_at = now() where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000f');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect_error($$select request_claim((select code from new_page))$$, 'HAS_PAGE');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
select pg_temp.expect_error($$select request_claim_base((select code from new_page))$$, 'permission denied');
select request_claim((select code from new_page));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select status = 'claim_requested' and open_count = 1 from admin_pages() a where a.page_id = (select page_id from new_page)), 'claim request and opens are tracked');
select pg_temp.expect_error($$select admin_decide_claim((select code from new_page), true)$$, 'ID_NOT_VERIFIED');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000f');
select submit_verification('00000000-0000-0000-0000-00000000000f/f.jpg', '00000000-0000-0000-0000-00000000000f/b.jpg', '00000000-0000-0000-0000-00000000000f/s.jpg');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_decide_verification('00000000-0000-0000-0000-00000000000f', true);
select pg_temp.check((select admin_decide_claim((select code from new_page), true) = 'ph-00000000-0000-0000-0000-00000000000f'), 'admin approves the claim');
reset role;
select pg_temp.check((select owner_id = '00000000-0000-0000-0000-00000000000f' from photographers where id = 'ph-00000000-0000-0000-0000-00000000000f'), 'the page moves to the new owner');
select pg_temp.check((select count(*) = 1 from portfolio_photos where page_id = 'ph-00000000-0000-0000-0000-00000000000f' and owner_id = '00000000-0000-0000-0000-00000000000f'), 'photos move with the page');
select pg_temp.check((select whatsapp = '96170111222' and owner_id = '00000000-0000-0000-0000-00000000000f' from contacts where page_id = 'ph-00000000-0000-0000-0000-00000000000f'), 'contacts move with the page');
select pg_temp.check((select plan = 'trial' and trial_end > now() + interval '55 days' from subscriptions where page_id = 'ph-00000000-0000-0000-0000-00000000000f'), 'a claimed page gets 2 months of Pro');
select pg_temp.check((select claimed_at is not null from page_invites where code = (select code from new_page)), 'claim is recorded');

-- rate limits: too many messages or reports in a short time are refused; admins are not limited
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000010', 'spam@test.lb');
select pg_temp.as_user('00000000-0000-0000-0000-000000000010');
insert into conversations (id, target_kind, target_id, context) values ('10000000-0000-0000-0000-000000000099', 'photographer', 'ph-00000000-0000-0000-0000-00000000000f', 'Hi');
do $$ begin for i in 1..20 loop insert into messages (conversation_id, text) values ('10000000-0000-0000-0000-000000000099', 'msg ' || i); end loop; end $$;
select pg_temp.expect_error($$insert into messages (conversation_id, text) values ('10000000-0000-0000-0000-000000000099', 'one too many')$$, 'RATE_LIMIT');
do $$ begin for i in 1..10 loop insert into reports (target_kind, target_id, reason) values ('photo', 'spam-' || i, 'other'); end loop; end $$;
select pg_temp.expect_error($$insert into reports (target_kind, target_id, reason) values ('photo', 'spam-11', 'other')$$, 'RATE_LIMIT');
reset role;
select pg_temp.check((select count(*) = 20 from messages where conversation_id = '10000000-0000-0000-0000-000000000099'), '20 messages a minute are allowed, the 21st is refused');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin for i in 1..12 loop insert into reports (target_kind, target_id, reason) values ('photo', 'admin-' || i, 'other'); end loop; end $$;
reset role;
select pg_temp.check((select count(*) = 12 from reports where target_id like 'admin-%'), 'admins are not rate limited');

-- claiming a place needs a verified ID too (Section 9)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
create temp table new_place as select * from admin_create_page('place', 'Old Mill', 'Jezzine', null, null, 'Heritage');
grant select on new_place to authenticated;
reset role;
insert into auth.users (id, email, phone, phone_confirmed_at) values ('00000000-0000-0000-0000-0000000000a1', 'mill@test.lb', '+96170000011', now());
select pg_temp.as_user('00000000-0000-0000-0000-0000000000a1');
select request_claim((select code from new_place));
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect_error($$select admin_decide_claim((select code from new_place), true)$$, 'ID_NOT_VERIFIED');
reset role;

-- block from a page without knowing the owner's id; list and unblock
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select block_content_owner('place', 'loc-a');
select pg_temp.check((select count(*) = 1 and bool_and(name = 'Pro') from my_blocks()), 'block the owner of a page, listed with their name');
delete from blocks where blocked = (select user_id from my_blocks() limit 1);
select pg_temp.check((select count(*) = 0 from my_blocks()), 'unblock');
select pg_temp.expect_error($$select block_content_owner('user', '00000000-0000-0000-0000-00000000000b')$$, 'cannot block yourself');
reset role;

-- admin reports tab: grouped per item, with names and the person's report history
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
insert into reports (target_kind, target_id, reason, note) values ('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 'fake_profile', 'Stolen photos');
select pg_temp.expect_error($$select * from admin_reports()$$, 'Admins only');
select pg_temp.expect_error($$select * from admin_user_reports('00000000-0000-0000-0000-00000000000a')$$, 'Admins only');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000e');
insert into reports (target_kind, target_id, reason) values ('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 'scam');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select report_count = 2 and target_label = 'Pro Photo' and user_name = 'Pro' and reasons @> array['scam', 'fake_profile'] and notes = array['Stolen photos'] and user_report_count >= 5
  from admin_reports() where target_id = 'ph-00000000-0000-0000-0000-00000000000a'), 'reports about one page are grouped, with names, reasons, notes and history');
select pg_temp.check((select count(*) = 0 from admin_reports() where target_id = 'loc-a'), 'handled reports are not in the open list');
select pg_temp.check((select count(*) = 1 from admin_reports('all') where target_id = 'loc-a' and status = 'dismissed'), 'but are in the full list');
select pg_temp.check((select count(*) >= 5 from admin_user_reports('00000000-0000-0000-0000-00000000000a')), 'report history per person');
select admin_moderate((select report_id from admin_reports() where target_id = 'ph-00000000-0000-0000-0000-00000000000a'), 'warn');
select pg_temp.check((select count(*) = 0 from admin_reports() where target_id = 'ph-00000000-0000-0000-0000-00000000000a'), 'acting closes the grouped reports');
reset role;
select pg_temp.check((select account_status = 'warned' from profiles where id = '00000000-0000-0000-0000-00000000000a'), 'warned');
update profiles set account_status = 'active' where id = '00000000-0000-0000-0000-00000000000a';

-- admin ID checks list
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-0000-0000-000000000011', 'newpro@test.lb', '{"full_name":"New Pro"}');
select pg_temp.as_user('00000000-0000-0000-0000-000000000011');
select submit_verification('00000000-0000-0000-0000-000000000011/f.jpg', '00000000-0000-0000-0000-000000000011/b.jpg', '00000000-0000-0000-0000-000000000011/s.jpg');
select pg_temp.expect_error($$select * from admin_verifications()$$, 'Admins only');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) = 1 from admin_verifications() where full_name = 'New Pro' and selfie_path like '%/s.jpg'), 'admins see who is waiting, with the file paths');
select pg_temp.check((select count(*) = 1 from admin_decide_verification('00000000-0000-0000-0000-000000000011', false, 'Photo too blurry') x(paths) where array_length(paths, 1) = 3), 'rejecting returns the 3 files to delete');
select pg_temp.check((select count(*) = 0 from admin_verifications() where full_name = 'New Pro'), 'decided ones leave the waiting list');
select pg_temp.check((select reason = 'Photo too blurry' and front_path is null from admin_verifications('rejected') where full_name = 'New Pro'), 'the reason is kept, the files are not');
reset role;

-- page statistics over time: views per day for the whole period, today's views counted
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select jsonb_array_length(s->'daily') = 7 and (s->'daily'->6->>'views')::int = 2 from page_stats('place', 'loc-a', 7) s), 'views per day for the last 7 days');
select pg_temp.check((select jsonb_array_length(s->'daily') = 90 and s ? 'period_rating' and s ? 'period_reviews' from page_stats('place', 'loc-a', 90) s), '90-day statistics');
-- visitor info: an admin can set it on someone else's place; another user cannot
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
update places set warning = 'Army post nearby', crowd = 'busy', best_time_ar = 'الغروب' where id = 'loc-a';
select pg_temp.check((select warning = 'Army post nearby' and crowd = 'busy' and best_time_ar = 'الغروب' from places where id = 'loc-a'), 'admin sets visitor info on any place');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
update places set warning = 'spam' where id = 'loc-a';
reset role;
select pg_temp.check((select warning = 'Army post nearby' from places where id = 'loc-a'), 'others cannot change visitor info');
-- phone login: an account made by SMS/WhatsApp code keeps the email typed in the form
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', null, '{"full_name":"Phone Person","email":"Phone@Test.lb","country_code":"+961","phone":"03123456"}');
select pg_temp.check((select email = 'phone@test.lb' and full_name = 'Phone Person' and phone = '03123456' from profiles where id = '00000000-0000-0000-0000-0000000000f1'), 'phone sign-up keeps the typed email');
-- Section 9: Pro perks
reset role;
update subscriptions set plan = 'basic' where page_id = 'ph-00000000-0000-0000-0000-00000000000a';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select (s->>'limited')::boolean and (s->>'whatsapp')::int = 0 and s ? 'views' from page_stats('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 30) s), 'Basic page sees only views');
select pg_temp.check(public.photo_limit('photographer', 'ph-00000000-0000-0000-0000-00000000000a') = 5, 'Basic keeps 5 photos');
select pg_temp.expect_error($$select page_stats_full('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 30)$$, 'permission denied');
reset role;
update subscriptions set plan = 'paid' where page_id = 'ph-00000000-0000-0000-0000-00000000000a';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select featured from pro_pages where page_id = 'ph-00000000-0000-0000-0000-00000000000a'), 'anyone sees Pro pages, featured by default');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select not (s->>'limited')::boolean and s ? 'sources' from page_stats('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 30) s), 'Pro page sees everything');
select pg_temp.check(public.photo_limit('photographer', 'ph-00000000-0000-0000-0000-00000000000a') = 15, 'paid starter plan: 15 photos');
update photographers set featured = false where id = 'ph-00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select not featured from pro_pages where page_id = 'ph-00000000-0000-0000-0000-00000000000a'), 'a Pro can turn off the Featured spot');
-- featured places
reset role;
update places set status = 'live' where id = 'loc-a';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select request_place_feature('loc-a')$$, 'NOT_YOUR_LIVE_PLACE');
select pg_temp.expect_error($$select admin_feature_place('loc-a', 30)$$, 'Admins only');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check(request_place_feature('loc-a', 'Weekends please') = request_place_feature('loc-a'), 'one open feature request per place');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) = 1 from admin_featured_places() where place_id = 'loc-a' and note = 'Weekends please'), 'admin sees the request');
select admin_feature_place('loc-a', 30);
select pg_temp.check((select featured_until > now() + interval '29 days' from featured_places where place_id = 'loc-a'), 'place featured for 30 days');
select pg_temp.check((select status = 'done' from feature_requests where place_id = 'loc-a'), 'request closed');
select admin_feature_place('loc-a', 0);
select pg_temp.check((select count(*) = 0 from featured_places where place_id = 'loc-a'), 'featuring stopped');
reset role;

-- smarter search (pg_trgm + aliases)
update places set name = 'Batroun Old Port', name_ar = 'مرفأ البترون', description = 'Fishing boats at sunset', status = 'live' where id = 'loc-a';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check(exists(select 1 from search_places('[["batroon"]]') where place_id = 'loc-a'), 'a typo still finds the place');
select pg_temp.check(exists(select 1 from search_places('[["البترون"], ["sunset"]]') where place_id = 'loc-a'), 'Arabic name plus another word');
select pg_temp.check(exists(select 1 from search_places('[["مرفا"]]') where place_id = 'loc-a'), 'Arabic letters evened out (مرفأ = مرفا)');
select pg_temp.check(not exists(select 1 from search_places('[["batroon"], ["wedding"]]') where place_id = 'loc-a'), 'every word must match');
select pg_temp.check(not exists(select 1 from search_places('[["tripoli"]]') where place_id = 'loc-a'), 'unrelated word does not match');
select pg_temp.check((select count(*) = 0 from search_places('"nope"')), 'bad input returns nothing');
select pg_temp.expect_error($$insert into search_aliases (alias, alias_norm, target) values ('Raouché', 'raouche', 'pigeon rocks')$$, 'row-level security');
reset role;
set role anon;
select pg_temp.check(exists(select 1 from search_places('[["batroun"]]') where place_id = 'loc-a'), 'visitors can search');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into search_aliases (alias, alias_norm, target) values ('Raouché', 'raouche', 'pigeon rocks');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select target = 'pigeon rocks' from search_aliases where alias_norm = 'raouche'), 'everyone reads the names admins added');
reset role;

-- watermark
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update photographers set watermark = 'name' where id = 'ph-00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select watermark = 'name' from photographers where id = 'ph-00000000-0000-0000-0000-00000000000a'), 'a pro sets their watermark');
select pg_temp.expect_error($$update photographers set watermark = 'huge' where id = 'ph-00000000-0000-0000-0000-00000000000a'$$, 'check constraint');
reset role;

-- photo moderation
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 'mod-off', false, 20);
select pg_temp.check((select moderation = 'ok' from portfolio_photos where url = 'mod-off'), 'checking off: new photos are shown as before');
update app_settings set value = '"on"' where key = 'photo_moderation';
select pg_temp.check(not public.photo_moderation_on(), 'only admins turn checking on');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
update app_settings set value = '"on"' where key = 'photo_moderation';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
create temp table seen_before as select count(*) n from portfolio_photos where page_id = 'ph-00000000-0000-0000-0000-00000000000a';
grant all on seen_before to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into portfolio_photos (page_kind, page_id, url, published, position) values ('photographer', 'ph-00000000-0000-0000-0000-00000000000a', 'mod-new', true, 21);
select pg_temp.check((select moderation = 'pending' from portfolio_photos where url = 'mod-new'), 'checking on: a new photo waits for the check');
update portfolio_photos set moderation = 'ok' where url = 'mod-new';
select pg_temp.check((select moderation = 'pending' from portfolio_photos where url = 'mod-new'), 'owner cannot mark their photo as checked');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from portfolio_photos where page_id = 'ph-00000000-0000-0000-0000-00000000000a') = (select n from seen_before), 'others do not see a photo being checked');
select pg_temp.expect_error($$select * from admin_photo_queue()$$, 'Admins only');
reset role;
select set_config('request.jwt.claim.sub', '', false);
update portfolio_photos set moderation = 'flagged', moderation_labels = '{"adult":"LIKELY"}' where url = 'mod-new';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check(exists(select 1 from admin_photo_queue() where url = 'mod-new' and moderation = 'flagged'), 'flagged photo is in the admin queue');
select admin_decide_photo('portfolio_photos', (select id from portfolio_photos where url = 'mod-new'), true);
select pg_temp.check((select moderation = 'ok' from portfolio_photos where url = 'mod-new'), 'admin approves a flagged photo');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update portfolio_photos set url = 'mod-new-2' where url = 'mod-new';
select pg_temp.check((select moderation = 'pending' from portfolio_photos where url = 'mod-new-2'), 'a replaced picture is checked again');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_decide_photo('portfolio_photos', (select id from portfolio_photos where url = 'mod-new-2'), false);
select pg_temp.check(not exists(select 1 from portfolio_photos where url = 'mod-new-2'), 'admin removes a photo');
update app_settings set value = '"off"' where key = 'photo_moderation';
reset role;

-- public links (slugs)
select pg_temp.check(public.slugify('Zahlé Old Souk!') = 'zahle-old-souk', 'slug from a name');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select slug is not null from photographers where id = 'ph-00000000-0000-0000-0000-00000000000a'), 'pages have a link');
update photographers set slug = 'stolen' where id = 'ph-00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select slug <> 'stolen' from photographers where id = 'ph-00000000-0000-0000-0000-00000000000a'), 'users cannot change their link');
select pg_temp.check((select slug = 'villa' from places_public where id = 'loc-a'), 'place link from its first name, readable in places_public');
reset role;
insert into places (id, owner_id, name, region, type, access, lat, lng, exact_location_visible, status)
  values ('loc-slug2', '00000000-0000-0000-0000-00000000000a', 'Batroun Old Port', 'Batroun', 'Beach', 'public', 34.25, 35.65, true, 'draft');
select pg_temp.check((select slug = 'batroun-old-port' from places where id = 'loc-slug2'), 'place link from its name');
insert into places (id, owner_id, name, region, type, access, lat, lng, exact_location_visible, status)
  values ('loc-slug3', '00000000-0000-0000-0000-00000000000a', 'مرفأ', 'Batroun', 'Beach', 'public', 34.25, 35.65, true, 'draft');
select pg_temp.check((select slug like 'place%' from places where id = 'loc-slug3'), 'Arabic-only name gets a plain link');
insert into places (id, owner_id, name, region, type, access, lat, lng, exact_location_visible, status)
  values ('loc-slug4', '00000000-0000-0000-0000-00000000000a', 'Batroun  Old-Port', 'Batroun', 'Beach', 'public', 34.25, 35.65, true, 'draft');
select pg_temp.check((select slug = 'batroun-old-port-2' from places where id = 'loc-slug4'), 'same name gets -2');
update places set name = 'Renamed Port' where id = 'loc-slug2';
select pg_temp.check((select slug = 'batroun-old-port' from places where id = 'loc-slug2'), 'link stays when the name changes');
delete from places where id in ('loc-slug2', 'loc-slug3', 'loc-slug4');

-- feedback
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into feedback (kind, message, app_version, platform) values ('bug', 'Map is slow in Zahle', '1.0.0', 'ios 18');
select pg_temp.check((select count(*) = 0 from feedback), 'people cannot read feedback (theirs or others)');
select pg_temp.expect_error($$insert into feedback (kind, message) values ('rant', 'hello there')$$, 'check constraint');
select pg_temp.expect_error($$insert into feedback (kind, message, user_id) values ('bug', 'pretend', '00000000-0000-0000-0000-00000000000a')$$, 'row-level security');
select pg_temp.expect_error($$select * from admin_feedback()$$, 'Admins only');
reset role;
set role anon;
select pg_temp.expect_error($$insert into feedback (kind, message) values ('bug', 'anon spam')$$, 'row-level security');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check(exists(select 1 from admin_feedback() where message = 'Map is slow in Zahle' and kind = 'bug'), 'admin sees feedback with the sender');
update feedback set status = 'done' where message = 'Map is slow in Zahle';
select pg_temp.check(not exists(select 1 from admin_feedback('new') where message = 'Map is slow in Zahle'), 'admin marks it done');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin for i in 1..9 loop insert into feedback (kind, message) values ('idea', 'idea ' || i); end loop; end $$;
select pg_temp.expect_error($$insert into feedback (kind, message) values ('idea', 'one too many')$$, 'FEEDBACK_LIMIT');
reset role;

-- claim button on unclaimed pages
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
create temp table claim_page as select * from admin_create_page('studio', 'Cedar Light Studio', 'Bcharre');
reset role;
grant all on claim_page to anon, authenticated;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.check(exists(select 1 from claimable_pages where page_kind = 'studio' and page_id = (select page_id from claim_page)), 'visitors see the page can be claimed');
select pg_temp.check(claim_code_for_page('studio', (select page_id from claim_page)) = (select code from claim_page), 'the claim button finds its code');
select pg_temp.expect_error($$select claim_code_for_page('photographer', 'ph-00000000-0000-0000-0000-00000000000a')$$, 'NOT_CLAIMABLE');
select pg_temp.check((select count(*) = 0 from page_invites), 'visitors cannot list invite codes');
reset role;

-- owner's business rules (9 Dec 2026): free months, plan levels, reels, selling, listing credits
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'new@test.lb', '{"full_name":"New Pro"}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
insert into photographers (id, owner_id, name) values ('ph-00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d1', 'New Pro');
select pg_temp.check((select plan = 'trial' and trial_end > now() + interval '55 days' from subscriptions where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'a new account gets its 2 free months without a button');
select pg_temp.check(not can_sell('photographer', 'ph-00000000-0000-0000-0000-0000000000d1'), 'selling is not free in the free months');
insert into page_reels (page_kind, page_id, url) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://www.instagram.com/reel/abc/');
select pg_temp.expect_error($$insert into page_reels (page_kind, page_id, url, published) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://evil.example/x', false)$$, 'check');
select pg_temp.expect_error($$insert into page_reels (page_kind, page_id, url) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://www.tiktok.com/@a/video/2')$$, 'REEL_LIMIT');
reset role;
select pg_temp.check(apply_store_purchase('00000000-0000-0000-0000-0000000000d1', 'ev1', 'snapspotter_photographer_sell_unlock') = 'ok', '$10 unlock applied');
select pg_temp.check(apply_store_purchase('00000000-0000-0000-0000-0000000000d1', 'ev1', 'snapspotter_photographer_sell_unlock') = 'duplicate', 'the same store event counts once');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check(can_sell('photographer', 'ph-00000000-0000-0000-0000-0000000000d1'), 'after the $10 the page can sell');
reset role;
-- free months end: Basic, no selling, no reels on show
update subscriptions set trial_end = now() - interval '1 day' where page_id = 'ph-00000000-0000-0000-0000-0000000000d1';
select expire_subscriptions();
select pg_temp.check((select plan = 'basic' and not selling_unlocked from subscriptions where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'after the free months: Basic, selling locked');
select pg_temp.check((select count(*) = 0 from page_reels where published and page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'Basic shows no reels');
-- plan levels from the store product name
select apply_store_event('00000000-0000-0000-0000-0000000000d1', 'photographer', 'INITIAL_PURCHASE', 'NORMAL', now() + interval '30 days', 'PLAY_STORE', 'snapspotter_photographer_premium');
select pg_temp.check((select tier = 'premium' from subscriptions where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'premium product → premium plan');
select pg_temp.check(photo_limit('photographer', 'ph-00000000-0000-0000-0000-0000000000d1') = 50 and reel_limit('photographer', 'ph-00000000-0000-0000-0000-0000000000d1') = 10, 'photographer $40: 50 photos, 10 reels');
select pg_temp.check((select top from pro_pages where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'photographer $40 is top of search');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check(can_sell('photographer', 'ph-00000000-0000-0000-0000-0000000000d1'), 'any plan includes selling');
insert into page_reels (page_kind, page_id, url, position) select 'photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://youtu.be/v' || g, g from generate_series(1, 10) g;
select pg_temp.expect_error($$insert into page_reels (page_kind, page_id, url) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://www.tiktok.com/@a/video/11')$$, 'REEL_LIMIT');
reset role;
select apply_store_event('00000000-0000-0000-0000-0000000000d1', 'photographer', 'PRODUCT_CHANGE', 'NORMAL', now() + interval '30 days', 'PLAY_STORE', 'snapspotter_photographer_plus');
select pg_temp.check((select count(*) = 3 from page_reels where published and page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'down to $25: 3 reels stay on show');
select pg_temp.check(not coalesce((select top from pro_pages where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), false), '$25 is not top of search');
select pg_temp.check((select photos = 15 and reels = 1 from plan_limits('studio', 'paid', 'starter'))
  and (select photos = 25 and reels = 5 from plan_limits('studio', 'paid', 'plus'))
  and (select photos = 60 and reels = 15 and not top from plan_limits('studio', 'paid', 'premium'))
  and (select photos = 15 and reels = 0 from plan_limits('photographer', 'paid', 'starter'))
  and (select photos = 30 and reels = 3 from plan_limits('photographer', 'paid', 'plus')), 'studio plans: 15+1, 25+5, 60+15, no top spot');
-- admin switches a plan on by hand (paid outside the app)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select admin_set_plan('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'premium', 1)$$, 'Admins only');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_set_plan('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'starter', 2);
select pg_temp.check((select plan = 'paid' and tier = 'starter' and store = 'manual' and current_period_end > now() + interval '55 days' from subscriptions where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'admin gives a plan for 2 months');
select pg_temp.check((select count(*) = 0 from page_reels where published and page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'photographer $15 has no reels');
select pg_temp.check(exists(select 1 from admin_plans() where page_id = 'ph-00000000-0000-0000-0000-0000000000d1' and tier = 'starter'), 'admin plan list');
select admin_set_plan('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'starter', 0);
select pg_temp.check((select plan = 'basic' from subscriptions where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'admin can end a plan');
-- listing credits: $5 a post
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect_error($$insert into places (id, owner_id, name, region, type, access, lat, lng, status, listing_paid) values ('loc-d0', '00000000-0000-0000-0000-0000000000d1', 'Boat', 'Jounieh', 'Yacht', 'private', 33.98, 35.61, 'under_review', true)$$, 'LISTING_NEEDS_CREDIT');
select pg_temp.expect_error($$insert into places (id, owner_id, name, region, type, access, lat, lng, status) values ('loc-d1', '00000000-0000-0000-0000-0000000000d1', 'Boat', 'Jounieh', 'Yacht', 'private', 33.98, 35.61, 'under_review')$$, 'LISTING_NEEDS_CREDIT');
insert into places (id, owner_id, name, region, type, access, lat, lng, status) values ('loc-d1', '00000000-0000-0000-0000-0000000000d1', 'Boat', 'Jounieh', 'Yacht', 'private', 33.98, 35.61, 'draft');
select pg_temp.expect_error($$update places set status = 'under_review' where id = 'loc-d1'$$, 'LISTING_NEEDS_CREDIT');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select credits = 0 from admin_find_user('new@test.lb')), 'admin finds a user by email');
select pg_temp.check(admin_add_listing_credits('00000000-0000-0000-0000-0000000000d1', 1) = 1, 'admin gives a listing credit');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
update places set status = 'under_review' where id = 'loc-d1';
select pg_temp.check((select listing_paid from places where id = 'loc-d1'), 'sending the listing uses the credit');
select pg_temp.check((select credits = 0 from listing_credits), 'credit used once');
update places set status = 'draft' where id = 'loc-d1';
update places set status = 'under_review' where id = 'loc-d1';
select pg_temp.check((select status = 'under_review' from places where id = 'loc-d1'), 'sending the same listing again is free');
update places set listing_paid = false where id = 'loc-d1';
select pg_temp.check((select listing_paid from places where id = 'loc-d1'), 'owner cannot unmark a paid listing');
reset role;
select pg_temp.check(apply_store_purchase('00000000-0000-0000-0000-0000000000d1', 'ev2', 'snapspotter_listing_post') = 'ok', '$5 purchase applied');
select pg_temp.check((select credits = 1 from listing_credits where user_id = '00000000-0000-0000-0000-0000000000d1'), 'a $5 store purchase gives one credit');
select pg_temp.check((select credits = 0 from listing_credits where user_id = '00000000-0000-0000-0000-00000000000a'), 'the earlier listing used its credit');

-- Hidden Gems: points and discount codes
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$insert into hidden_gems (title, location, description, photo_url, own_photo, how_to_get, best_time, entry) values ('Secret cove', 'Batroun coast', 'A quiet cove with clear water', 'https://x.test/a.jpg', false, 'Walk down from the old road', 'Sunset', 'free')$$, 'own_photo');
insert into hidden_gems (title, location, description, photo_url, own_photo, how_to_get, best_time, entry) values ('Secret cove', 'Batroun coast', 'A quiet cove with clear water', 'https://x.test/a.jpg', true, 'Walk down from the old road', 'Sunset', 'free');
insert into hidden_gems (title, location, description, photo_url, own_photo, how_to_get, best_time, entry) values ('Old mill', 'Chouf', 'A stone mill by the river', 'https://x.test/b.jpg', true, 'Follow the river path 10 min', 'Morning', 'free');
select pg_temp.expect_error($$insert into hidden_gems (title, location, description, photo_url, own_photo, status, how_to_get, best_time, entry) values ('Cheat', 'Chouf', 'Approving my own gem', 'https://x.test/c.jpg', true, 'approved', 'Follow the river path 10 min', 'Morning', 'free')$$, 'row-level security');
select pg_temp.expect_error($$update hidden_gems set status = 'approved'$$, 'permission denied');
select pg_temp.expect_error($$select admin_review_gem((select id from hidden_gems where title = 'Old mill'), true)$$, 'NOT_ADMIN');
select pg_temp.expect_error($$select redeem_points(100, 'photo_session')$$, 'NOT_ENOUGH_POINTS');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) = 2 from admin_gems('pending')), 'admin sees the gems waiting');
select admin_review_gem((select id from hidden_gems where title = 'Secret cove'), true);
select pg_temp.expect_error($$select admin_review_gem((select id from hidden_gems where title = 'Secret cove'), true)$$, 'GEM_ALREADY_REVIEWED');
select pg_temp.check((select balance = 50 from user_points where user_id = '00000000-0000-0000-0000-00000000000b'), 'an approved gem gives 50 points, once');
select admin_review_gem((select id from hidden_gems where title = 'Old mill'), true);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$select redeem_points(150, 'photo_session')$$, 'BAD_TIER');
select pg_temp.check(redeem_points(100, 'photo_session') ~ '^GEM10-[A-Z2-9]{6}$', '100 points give a 10% code');
select pg_temp.check((select balance = 0 from user_points), 'points are spent');
select pg_temp.check((select count(*) = 3 from points_events), 'points history: +50, +50, -100');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect_error($$select * from use_discount_code('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', (select code from discount_codes limit 1), false)$$, 'CODES_NOT_ACCEPTED');
insert into code_partners (page_kind, page_id) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect_error($$insert into code_partners (page_kind, page_id) values ('photographer', 'ph-00000000-0000-0000-0000-00000000000a')$$, 'row-level security');
reset role;
create temp table gem_code as select code from discount_codes limit 1;
grant select on gem_code to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check((select count(*) = 0 from discount_codes), 'a pro cannot list other people''s codes');
select pg_temp.expect_error($$select * from use_discount_code('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'GEM10-NOPE22', false)$$, 'CODE_NOT_FOUND');
select pg_temp.check((select percent_off = 10 from use_discount_code('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', lower((select code from gem_code)), false)), 'a pro checks a code (any letter case)');
select * from use_discount_code('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', (select code from gem_code), true);
select pg_temp.expect_error($$select * from use_discount_code('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', (select code from gem_code), true)$$, 'CODE_USED');
reset role;
select pg_temp.check((select used_page_id = 'ph-00000000-0000-0000-0000-0000000000d1' from discount_codes), 'the code is marked used by that page');

-- SnapSpotter's own pages: the house plan (owner, 9 Dec 2026)
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect_error($$select admin_set_house('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', true)$$, 'Admins only');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select admin_set_house('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', true);
reset role;
select pg_temp.check(photo_limit('photographer', 'ph-00000000-0000-0000-0000-0000000000d1') = 1000 and reel_limit('photographer', 'ph-00000000-0000-0000-0000-0000000000d1') = 100, 'house plan: no practical limit');
select pg_temp.check(can_sell('photographer', 'ph-00000000-0000-0000-0000-0000000000d1'), 'house plan can sell');
select expire_subscriptions();
select pg_temp.check((select plan = 'paid' and tier = 'house' from subscriptions where page_id = 'ph-00000000-0000-0000-0000-0000000000d1'), 'house plan never expires');
select pg_temp.check(exists(select 1 from pro_pages where page_id = 'ph-00000000-0000-0000-0000-0000000000d1' and top), 'house plan is top of search');

-- Stories: admins write, everyone reads what is published
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.expect_error($$insert into stories (title_en, title_ar, body_en, body_ar) values ('Golden hour', 'الساعة الذهبية', 'Shoot in the hour after sunrise.', 'صوّر في الساعة التي تلي الشروق.')$$, 'row-level security');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into stories (title_en, title_ar, body_en, body_ar, status) values ('Golden hour', 'الساعة الذهبية', 'Shoot in the hour after sunrise.', 'صوّر في الساعة التي تلي الشروق.', 'published');
insert into stories (title_en, title_ar, body_en, body_ar) values ('Draft one', 'مسودة', 'Not ready to be read by anyone.', 'ليست جاهزة للقراءة بعد.');
select pg_temp.check((select published_at is not null from stories where title_en = 'Golden hour'), 'publishing sets the date');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check((select count(*) = 1 from stories), 'visitors see only published stories');
update stories set title_en = 'Hacked';
select pg_temp.check((select title_en = 'Golden hour' from stories), 'visitors cannot edit stories');

-- Stories like Instagram (owner, 9 Dec 2026): pages post photos that disappear after 24 hours
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
update photographers set status = 'published', hidden = false where id = 'ph-00000000-0000-0000-0000-0000000000d1';
reset role;
update subscriptions set plan = 'trial', tier = null where page_id = 'ph-00000000-0000-0000-0000-0000000000d1';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$insert into pro_stories (page_kind, page_id, url) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://x.test/s.jpg')$$, 'row-level security');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
insert into pro_stories (page_kind, page_id, url, caption, expires_at) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://x.test/s.jpg', 'Today in Byblos', now() + interval '30 days');
select pg_temp.check((select expires_at < now() + interval '25 hours' from pro_stories), 'a story always ends after 24 hours');
insert into pro_stories (page_kind, page_id, url) values ('photographer', 'ph-00000000-0000-0000-0000-0000000000d1', 'https://x.test/s2.jpg');
select pg_temp.check((select count(*) = 2 from pro_stories), 'free months: more than one story a day, no plan needed');
delete from pro_stories where url = 'https://x.test/s2.jpg';
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) = 1 from live_story_pages()), 'visitors see the page circle');
select pg_temp.check((select count(*) = 1 from pro_stories), 'visitors see the story');
select see_story((select id from pro_stories));
select see_story((select id from pro_stories));
select pg_temp.check((select count(*) = 1 from pro_story_views), 'a view is counted once');
select pg_temp.check((select count(*) = 0 from story_viewers((select id from pro_stories))), 'visitors cannot list who watched');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check((select count(*) = 1 from story_viewers((select id from pro_stories))), 'the owner sees who watched');
select see_story((select id from pro_stories));
select pg_temp.check((select count(*) = 1 from pro_story_views), 'the owner''s own views are not counted');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
delete from pro_stories;
insert into reports (target_kind, target_id, reason) values ('story', (select id::text from pro_stories), 'inappropriate_photos');
reset role;
select pg_temp.check((select count(*) = 1 from pro_stories), 'visitors cannot delete stories');
select pg_temp.check((select target_user = '00000000-0000-0000-0000-0000000000d1' from reports where target_kind = 'story'), 'a story report points to its owner');
update subscriptions set plan = 'paid', tier = 'plus' where page_id = 'ph-00000000-0000-0000-0000-0000000000d1';
select pg_temp.check(story_limit('photographer', 'ph-00000000-0000-0000-0000-0000000000d1') = 100 and story_limit('creator', 'cr-x') = 100, 'stories do not depend on the plan');
update pro_stories set expires_at = now() - interval '1 minute';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) = 0 from live_story_pages()), 'ended stories are gone');
reset role;

-- equipment for sale (owner, 11 Dec 2026)
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'unconfirmed@test.lb', null, '{"full_name":"Not Yet"}');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_error($$insert into gear_items (title, category, condition, photos, whatsapp) values ('Canon R6', 'camera', 'good', array['https://x/a.jpg'], '+96170000000')$$, 'GEAR_VERIFY');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect_error($$insert into gear_items (owner_id, title, category, condition, photos, whatsapp, hidden) values ('00000000-0000-0000-0000-00000000000a', 'Canon R6', 'camera', 'good', array['https://x/a.jpg'], '+96170000000', true)$$, 'permission denied');
insert into gear_items (title, category, condition, price_usd, photos, whatsapp)
  values ('Canon R6', 'camera', 'good', 1200, array['https://x/a.jpg'], '+96170000000');
select pg_temp.check((select owner_id = '00000000-0000-0000-0000-00000000000b' and not hidden and status = 'listed' and seller_name = 'Client' from gear_items), 'a new item belongs to the seller, is listed and shows their first name');
select pg_temp.expect_error($$insert into gear_items (title, category, condition, photos, whatsapp) values ('X', 'camera', 'good', array['https://x/a.jpg'], '+96170000000')$$, 'check');
select pg_temp.expect_error($$insert into gear_items (title, category, condition, photos, whatsapp) values ('Lens', 'lens', 'good', array[]::text[], '+96170000000')$$, 'check');
select pg_temp.expect_error($$select whatsapp from gear_items$$, 'permission denied');
select pg_temp.check(gear_contact((select id from gear_items)) = '+96170000000', 'the seller can read their own number');
select pg_temp.expect_error($$update gear_items set hidden = true$$, 'permission denied');
update gear_items set title = 'Canon R6 body';
select pg_temp.check((select not hidden and owner_id = '00000000-0000-0000-0000-00000000000b' and title = 'Canon R6 body' from gear_items), 'the seller edits the item but not its moderation');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.check((select count(*) = 1 from gear_items), 'visitors see equipment for sale');
select pg_temp.expect_error($$select gear_contact((select id from gear_items))$$, 'permission denied');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check(gear_contact((select id from gear_items)) = '+96170000000', 'a signed-in buyer gets the number on WhatsApp tap');
update gear_items set status = 'hidden';
delete from gear_items;
select pg_temp.check((select count(*) = 1 from gear_items where status = 'listed'), 'others cannot change or delete an item');
insert into reports (target_kind, target_id, reason) values ('gear', (select id::text from gear_items), 'scam');
reset role;
select pg_temp.check((select count(*) = 1 from gear_contact_events), 'the tap is counted');
select pg_temp.check((select target_user = '00000000-0000-0000-0000-00000000000b' from reports where target_kind = 'gear'), 'an equipment report points to its seller');
select hide_content('gear', (select id::text from gear_items));
set role anon;
select pg_temp.check((select count(*) = 0 from gear_items), 'hidden items disappear');
reset role;
select hide_content('gear', (select id::text from gear_items), false);
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
update gear_items set status = 'sold';
select pg_temp.expect_error($$select gear_contact((select id from gear_items where owner_id <> auth.uid() limit 1))$$, 'NOT_FOUND');
delete from gear_items;
select pg_temp.check((select count(*) = 0 from gear_items), 'the seller deletes the item');
reset role;

\echo ALL RULE TESTS PASSED
