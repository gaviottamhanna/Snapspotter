# Launch checklist (for the owner)

Tick each box as you go. Guides: SETUP_KEYS.md (accounts and keys), PAYOUTS.md (bank),
PHOTOS.md (your photos), README.md (technical setup).

## 1. Accounts
- [ ] Apple Developer Program ($99/year): <https://developer.apple.com/programs/enroll/>
      (as a company you also need a free D-U-N-S number; allow 1–2 weeks)
- [ ] Google Play developer account ($25 once): <https://play.google.com/console/signup>
      (new personal accounts must run a closed test with testers for 14 days before going public)
- [ ] Expo account and `npx eas init` (SETUP_KEYS.md → 3)
- [ ] A support email address for the stores and the app (e.g. support@your-domain), in `.env` as
      `SUPPORT_EMAIL` (and `SUPPORT_WHATSAPP` if you want a WhatsApp help line)
- [ ] The domain `snapspotter.app` (or another) for the web pages, invite links and email

## 2. Keys (SETUP_KEYS.md)
- [ ] Supabase project created; URL, anon key and service role key in `.env`
- [ ] Database set up: migrations applied (README → Supabase)
- [ ] Edge functions deployed: `send-push`, `delete-account`, RevenueCat webhook, `places-search`,
      `moderate-photo`, `public-page` (README)
- [ ] Google Places key on the server (`GOOGLE_PLACES_KEY`, SETUP_KEYS.md → 2d): without it the photo map
      shows only the 8 main heritage sites, no studios or photographers
- [ ] Google Cloud Vision key on the server (`GOOGLE_VISION_KEY`, SETUP_KEYS.md → 2e): without it new photos
      wait for you to check them by hand in Admin
- [ ] Website and app links (SETUP_KEYS.md → 2f): domain on Netlify, `npm run site:redirects`,
      `PUBLIC_SITE_URL`, `APPLE_TEAM_ID` and `ANDROID_SHA256` on the server
- [ ] Vault secrets for push notifications (`project_url`, `service_role_key`) (README)
- [ ] Google Maps keys for iOS and Android, each restricted to `com.gaviotta.snapspotter`
- [ ] Budget alert and daily cap on Google Cloud
- [ ] Supabase on the **Pro** plan (daily backups), own email sender (SMTP) and rate limits (SETUP_KEYS.md → 2b, BACKUPS.md)
- [ ] Optional: Sentry DSN, PostHog key
- [ ] Same keys added to EAS → Environment variables (not the service role key)
- [ ] `npm run check-env` shows no missing app keys
- [ ] Make your own account an admin (README → "Admins")

## 3. Bank and subscriptions (PAYOUTS.md)
- [ ] Asked your bank the questions in PAYOUTS.md → 3
- [ ] Apple: Paid Apps Agreement, bank account, W-8BEN tax form → status **Active**
- [ ] Google: payments profile, bank account, tax info; checked Lebanon can sell
- [ ] Subscriptions created in both stores ($15 photographer, $25 studio, 2-month free trial)
- [ ] RevenueCat set up, keys in `.env`, `SUBSCRIPTIONS_ENABLED=true`
- [ ] Or decided to launch free first (`SUBSCRIPTIONS_ENABLED=false`): Basic plan and free trial only

## 4. Legal
- [ ] Privacy policy and terms read and adapted by a lawyer (in the app: Account → Privacy / Terms;
      files in `src/legal/content.ts`)
- [ ] Privacy policy and terms published at a web address (the stores ask for the link): they are
      built into the website as `/privacy.html` and `/terms.html` (`npm run legal:web` after any change)
- [ ] Your name or company and address filled in: `OPERATOR_EN` / `OPERATOR_AR` in `src/legal/content.ts`
- [ ] After the lawyer's review: set `LEGAL_DRAFT = false` in `src/legal/content.ts` (removes the "draft"
      notice), run `npm run legal:web`

## 5. Content: your photos and the first 30 pages
- [ ] Place photos imported (`npm run import:photos` on a computer with internet), checked, and
      `src/data/places_photos.json` committed
- [ ] Your Gaviotta and Gaviotta Studios pages created in the app, with your own photos (PHOTOS.md)
- [ ] Your ID verified in the app, pages approved in Admin
- [ ] Spreadsheet of the first 20–30 photographers, studios and places (start from
      `data/pages_template.csv`) loaded with `npm run import:pages -- data/my_pages.csv`
- [ ] Invites sent from Admin → Pages and invites → **Send invite on WhatsApp**
- [ ] Claims approved as people join (they verify their ID first)

## 6. Store listings
- [ ] App name, subtitle, description and keywords in English and Arabic
- [ ] Screenshots: iPhone 6.9" and 6.5", Android phone (from the real app with real photos)
- [ ] App icon and feature graphic (Google)
- [ ] Apple App Privacy answers and Google Data safety form: copy the answers from STORE_PRIVACY.md (account details,
      phone, photos, approximate location, ID for verification, usage statistics)
- [ ] Age rating questionnaires
- [ ] A demo account for the store reviewers (email and code), written only in the store review notes
- [ ] Contact email and privacy policy link entered in both stores

## 7. Test on real phones (full list in TESTING.md)
Do each in **English and Arabic**, on an **iPhone** and an **Android phone**:
- [ ] Sign up, verify, log out, log in
- [ ] Explore, search (English, Arabic, Arabizi like "3anjar"), map, region filter
- [ ] Place page: photos and credits, directions, share
- [ ] Book on WhatsApp opens WhatsApp with the message; Instagram opens the app
- [ ] Send an inquiry; the pro receives a push notification
- [ ] Create a photographer page, upload photos, 5-photo limit on Basic, free trial
- [ ] Studio page, creator page, location listing
- [ ] Report a page and block a user
- [ ] Change the language; the layout flips to right-to-left
- [ ] Airplane mode: saved data still shows; actions go out when back online
- [ ] Weak connection (e.g. 3G or a slow network): photos load, nothing freezes
- [ ] Delete account
- [ ] Admin: approve a page, Pages and invites, claim approval

## 8. Build and publish
- [ ] On launch day: send the villa owners (the owner's friends) a WhatsApp message with their invite link from Admin → Pages and invites, so they get access to their villa page (owner, 21 Dec)
- [ ] On launch day: hide the testers' Hidden Gems (Saeed's "Mount Hermon" and "Sawfar", 16 Dec): set them to `rejected` with reason "test before launch" (owner, 21 Dec: only new, real gems after launch)
- [ ] After the app is live: put the App Store link in Supabase → `app_settings` → `store_urls` (README → Updates after launch)
- [ ] `npx eas build --platform all --profile production`
- [ ] Upload with `npx eas submit` (or Transporter / Play Console)
- [ ] TestFlight and Google closed testing with a few friends first
- [ ] Submit for review; answer reviewer questions quickly

## Code status
All of PLAN.md is built and tested (see PROGRESS.md). Nothing on this list waits for code: every
open box above is an account, a key, content, a lawyer's review or a test on real phones.
