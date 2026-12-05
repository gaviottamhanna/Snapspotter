-- Section 12: "Please update the app".
-- Phones older than min_version see a full-screen message with a button to the store.
-- Change them in Supabase → Table Editor → app_settings (or SQL), no new app needed:
--   update app_settings set value = '{"ios":"1.1.0","android":"1.1.0"}' where key = 'min_version';
-- store_urls: fill in the App Store link once the app has one (App Store Connect → App Information
-- → Apple ID, e.g. https://apps.apple.com/app/id1234567890).
insert into public.app_settings (key, value) values
  ('min_version', '{"ios": "1.0.0", "android": "1.0.0"}'),
  ('store_urls', '{"ios": "", "android": "https://play.google.com/store/apps/details?id=com.gaviotta.snapspotter"}')
on conflict (key) do nothing;

-- Help screen contacts (Account → Help). Empty values fall back to SUPPORT_EMAIL / SUPPORT_WHATSAPP
-- built into the app. whatsapp: Lebanese mobile as 961XXXXXXXX.
insert into public.app_settings (key, value) values
  ('support', '{"email": "", "whatsapp": ""}')
on conflict (key) do nothing;
