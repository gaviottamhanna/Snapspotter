# SnapSpotter – progress

Last updated: 2026-12-05

## ✅ Done
- **1. Supabase backend**: auth, Postgres tables with row-level security, storage buckets, realtime, local outbox for offline writes.
- **2. RevenueCat subscriptions**: Pro plans, free trial, billing-issue banner.
- **3. WhatsApp and Instagram contact**: "Book on WhatsApp" as the main button, +961 number checks, Instagram app with web fallback.
- **4. Arabic and right-to-left layout**: full ar.json, Cairo font, language switch in Account.
- **5. Weak or no internet**: cached catalog, offline bar, retry with backoff, photo caching.
- **6. Pre-launch**: push notifications, Maps keys from env, LBP prices, privacy and terms pages, EAS config.
- **7. Real place photos (first version)**, new villages and regions grouped by governorate.
- **8. Database side** (committed, tested with 56 checks): private contact details revealed only to signed-in users (daily limit), reviews (only after contacting, one reply from the owner), reports with auto-hide at 3 reporters, admin warn/suspend/ban, blocks, ID verification with a private bucket, analytics without personal data, delete-account server function, admin report emails.
- **Part D.1 Real photos import script**: `scripts/import_place_photos.ts` + `scripts/place_photo_queries.json` (30 places), Commons → Unsplash → Pexels, licence and content filters, 1600px + 400px thumbs to the `place-photos` bucket, `--force`, report. Initials avatars instead of fake faces.

## ✅ Part D, parts 2–5 (photo credits, no fake people)
Done:
- `Place.images` is now a list of `{ url, thumbUrl, author, license, licenseUrl, sourceUrl, source }` (`src/types.ts`). Lists, cards and map use the thumbnail (`placeThumb` in `src/lib/images.ts`); the place screen uses the full photo and shows "Photo: author · licence · Source" (`src/components/PhotoCredit.tsx`).
- `avatar()` helper deleted; no picsum or pravatar on phones.
- Made-up photographers, studios and creators moved to `src/data/demoPeople.ts`, loaded only when `__DEV__`. Gaviotta and Gaviotta Studios kept with empty photos and TODOs for the owner's own uploads.
- Old saved locations on the phone are converted to the new photo format.
- Empty galleries: visitors see no gallery; the owner sees "Add your first photos" (`src/components/AddPhotosPrompt.tsx` on photographer, studio and creator pages).
- Removed the generated people drawings from `public/preview`; no "picsum", "pravatar" or "unsplash.it" left in the code (only in tests that check for them).
- Checked Explore, Search, Map, Place, Gaviotta and Gaviotta Studios in the web preview: no errors. Initials use the brand colours.

**Part D is done** apart from running the import (owner, see Problems).

## 🔄 In progress
Order of work: Section 10 (owner's manual tasks) → Section 11 (full Arabic) → Section 12 (launch essentials) → rest of Section 8 → Section 9.
- Section 10.A done so far: `.env.example` with every key explained, keys read in `app.config.ts` (Maps keys removed from app.json), `src/lib/config.ts`, `npm run check-env`, optional Sentry and PostHog (`src/lib/monitoring.ts`), `SUBSCRIPTIONS_ENABLED` flag.
- SETUP_KEYS.md written (step-by-step for every account, which are free). **10.A done.**
- 10.B done: PAYOUTS.md (Apple and Google bank and tax steps, bank questions, fallback options); with SUBSCRIPTIONS_ENABLED=false the subscription screen shows only Basic and the free trial (no store sales).
- 10.C: profile photo can now be set on the Portfolio screen (next to cover, reorder, publish, delete, multi-pick, which already worked).
- Fixed (part of section 8): profile and place forms save WhatsApp/Instagram to the private `contacts` table; visitors' WhatsApp and Instagram buttons fetch the details on tap through `reveal_contact` (sign-in, blocks, daily limit). Files: `src/lib/remote.ts`, `src/components/contact.tsx`.
- `npm run import:my-photos` (`scripts/import_my_photos.ts`): folder per page/place, avatar and cover files, resize, upload, credit to the owner; PHOTOS.md explains it. Owner photos show a credit without a source link. **10.C done.**
- 10.D database done: `supabase/migrations/20261205000800_unclaimed_pages.sql` (admin creates unclaimed pages with invite codes; tracks sent / opened / claim requested / claimed; claim needs admin approval and a verified ID for pros; the page moves to the claimer with 2 months of Pro; unclaimed pages show no WhatsApp and can't be reviewed). Tested (all database checks pass).
- 10.D app side: Admin → Pages and invites (`app/admin-pages.tsx`: all pages with status unclaimed / invited / claim request / claimed / ID verified / live, invited date, opens, claimed date, "Send invite on WhatsApp" with the English + Arabic message, share link, approve/refuse claims); `app/admin-page-new.tsx` (create a page with name, region, Instagram, WhatsApp, photos); claim screen `app/claim/[code].tsx` (remembers the link through sign-up).
- `npm run import:pages -- data/my_pages.csv` (`scripts/import_pages.ts`) with `data/pages_template.csv`: checks every row, creates the pages (and photos), writes `data/pages_invites.csv` with the invite links (kept out of git: it has phone numbers).
- LAUNCH_CHECKLIST.md written; README rewritten with setup steps (Supabase, functions, Vault secrets, admins, scripts, languages). **Section 10 done.**
- Section 11 started: `npm run check-i18n` (`scripts/check_i18n.ts`) fails when a text is missing in English or Arabic.
- 11: remaining English in screens translated (Explore feed chips and region chip, Map region title, Admin queue lines, payment error); Arabic words unified: ستوديو, إنستغرام, واتساب; Arabic note on Whish payment rewritten in standard Arabic.
- 11: language switch (English / العربية) on sign-up, log-in and the "How will you use SnapSpotter" onboarding screen, and in Account (`src/components/LanguageSwitch.tsx`); saved on the phone, applies right away (restart flips the layout). First launch follows the phone's language.
- 11 right-to-left check: no left/right styles left in the code (only the two intentional Arabic notes); text boxes start on the right in Arabic, emails / phones / links stay left-to-right (`Field` in `src/components/ui.tsx`); the Send arrow in messages flips; all texts start on the reading side even for Latin names (`src/theme.ts`); values inside Arabic sentences (names, phone numbers, $150, dates) are wrapped in invisible direction isolates (`src/i18n/index.ts`), so they don't reorder the sentence. Cairo's own line spacing kept (no clipped letters). Checked in the web preview: sign-up, photographer, studio, explore, account, saved, subscription.
- 11 bilingual places (app side): Arabic names, descriptions and rules for the 30 sample places (`src/data/placesAr.ts`); `Place` has nameAr, descriptionAr, rulesAr, bestTimeAr, permitNoteAr, warning, warningAr; `placeName` / `placeText` (`src/lib/localized.ts`) used on the place page, cards, map, search (matches Arabic names too), saved, my locations; "Open 24h" translated. Regions, types and specialties already had Arabic names.
- 11 database: `supabase/migrations/20261205000900_place_arabic.sql` adds name_ar, description_ar, rules_ar, best_time_ar, permit_note_ar, warning, warning_ar to places (and to `places_public`); read and saved in `src/lib/remote.ts`; `npm run seed` loads the Arabic texts; database tests pass. The listing form (`app/location/new.tsx`) has an optional "In Arabic" part (name, description, rules).
- 11 Arabic screen check (web preview): place pages, map, search, requests, messages, account, pro dashboard and forms, listing form, legal pages. Fixed: text boxes take the right-to-left direction (search hint quotes were misplaced); Arabic lines starting with a Latin word ("SnapSpotter …") get a right-to-left mark (`rtlText`, also on the legal pages); request dates are stored as 2026-12-12 and shown in the app language (`formatDay`); counted texts use the Arabic plural forms (محادثة واحدة، محادثتان، 3 محادثات، 11 محادثة).
- **Section 11 done** (left for later, noted): the automatic "New request: …" chat message is English (rewritten with the inquiry-only change in Section 8); photographers' own bios and packages are in whatever language they write.
- Section 12 started: Jest + React Native Testing Library set up (`npm run test:app`, tests in `tests/`, phone-only modules mocked in `tests/setup.ts`, `tests/render.tsx` renders the store like the app). First test: sign up, wrong/right code, roles, log out, log in (`tests/auth.test.tsx`).
- 12 tests: `tests/proPage.test.tsx` — create a photographer page, review, publish; 5-photo limit (6th photo is a draft, can't publish until one is unpublished); trial only after publishing, 2 months, once per page, back to Basic keeps all photos with only 5 published. 7 tests pass.
- 12 tests: WhatsApp button (opens wa.me with number and message, hidden without a number, private number fetched on tap, refusal explained) and Instagram button (app, else website) in `tests/whatsapp*.test.tsx`; language switch (saves Arabic, right-to-left, restart) in `tests/language.test.tsx`. 14 tests pass.
- 12: TESTING.md written (automatic test commands + manual checklist for iPhone and Android, English and Arabic, weak internet and offline). **Testing item done** (report/block test comes with the report/block screens of Section 8).
- 12: STORE_PRIVACY.md written: what the app collects (checked against the code), the answers for Apple App Privacy and Google Data safety, and Apple's user-content rules checklist. Moderation (approval queue, auto-hide after 3 reports) and terms work; **report and block buttons, delete-account button and the contact screen are still missing** (Section 8 / Help screen) — the app must not be sent to Apple before they exist.
- 12: STORE_REVIEW.md: how to make the reviewers' demo account (a separate mailbox, because sign-in is by email code), where to write the login (store forms only, not GitHub), reviewer notes in English and Arabic, common rejection reasons. iPhone permission messages now also in Arabic (`locales/ar.json`), location message mentions pinning a place. **Store approval item done on paper**; the report/block/delete buttons it depends on come with Section 8.
- 12 legal pages: privacy policy and terms (English + Arabic, `src/legal/content.ts`) now also cover contact taps being logged for daily limits, reviews showing your name, WhatsApp showing your number, payments between users outside the app (new section), ending your account (new section); "uploads are checked automatically" softened to "may be" (not built yet). A "Draft — being reviewed by a lawyer" notice shows in the app and on the web pages while `LEGAL_DRAFT = true`. Owner name/address placeholder (`OPERATOR_EN/AR`). Web pages `public/privacy.html`, `public/terms.html` built from the same text (`npm run legal:web`). **Legal item done** (lawyer review is the owner's).
- 12 rate limits: `supabase/migrations/20261205001000_rate_limits.sql` — messages 20/minute and 500/day, new conversations 30/day, inquiries 10/hour and 30/day, reports 10/day, reviews 5/day, new place listings 10/day per user (admins and server not limited); the app shows "You're doing that too often…". Sign-in: one code per minute per email, codes valid 15 minutes, 30 sign-ins and 30 code checks per 5 minutes per IP (`supabase/config.toml`; the resend button now waits 60 s). SETUP_KEYS.md: own email sender (SMTP) + the same limits in the Supabase dashboard + a daily cap on Google Maps. Database tests pass.
- 12 caching: `src/lib/cache.ts` (`cached(key, maxAge, load)`: keeps answers on the phone, one call shared between screens, old answer when offline; 4 tests) — to be used by the weather/sun feature in Section 8 (weather cached 1 hour per place). Listings are already cached by React Query; maps on phones are free (daily cap set in Google Cloud). **Cost and abuse item done** except BACKUPS.md.
- 12: BACKUPS.md (Supabase Pro daily backups + how to restore, Point-in-Time option, weekly own copies, restore steps, calendar); `npm run backup:db` (`scripts/backup_db.sh`, pg_dump, needs `SUPABASE_DB_URL`) and `npm run backup:photos` (`scripts/backup_photos.ts`, copies portfolio and place photos, skips ID documents, only new files when run again). `backups/` is ignored by git. **Cost and abuse item done.**
- 12 updates: expo-updates installed; `app.config.ts` sets the update URL (from `EAS_PROJECT_ID`) and runtime version = app version; `eas.json` channels preview/production. "Please update SnapSpotter" screen (`src/components/UpdateGate.tsx`, `src/lib/version.ts`) when the app is older than `app_settings.min_version` (migration `20261205001100_min_version.sql`, with `store_urls`); never blocks offline. 3 unit tests + 3 app tests. README → "Updates after launch" explains `eas update`, version bumps and forcing an update. **Updates item done.**
- 12 help: Account → Help and contact (`app/help.tsx`): support email (mailto) and WhatsApp buttons, 9 FAQ answers in English and Arabic (booking on WhatsApp, prices, creating a page, ID check, where to shoot, no-shows/scams, claiming a page, language, deleting the account); readable before signing in. Contacts from `SUPPORT_EMAIL` / `SUPPORT_WHATSAPP`, changeable in `app_settings.support` (`src/lib/support.ts`). 2 tests. **Support item done.**
- **Section 12 done**, except what depends on Section 8 screens (report/block test; the FAQ and store notes already mention Delete account and reporting).
- 8 (started): database `20261205001200_block_actions.sql` (`block_content_owner`: block the owner of a page/place/review/message without seeing their id; `my_blocks`: list of people I blocked), tested. `src/lib/remote.ts`: `report`, `blockOwner`, `myBlocks`, `unblock`, `deleteAccount`; pages and places of people I blocked are hidden from me in the catalog. Photo backup now also copies the `places` bucket. **Next: Report/Block buttons (pages, places, chat), Blocked people + Delete account in Account.**
- Next: rest of Section 8 — report and block buttons, Delete account in Account, ID verification screen (`app/verify-id.tsx`, already linked from the claim screen) first, since the stores need them; then inquiry-only requests, reviews UI, verified filter, admin tabs, sun and weather (use `src/lib/cache.ts`), place info fields, pro stats, search synonyms.

## ⏳ Not started
- **Section 8 – app screens** (the database part is done):
  - Inquiry-only requests (remove offers and booking statuses).
  - Reviews UI, ratings on cards, sort/filter by rating, "Verified only" filter and badge.
  - Report and block buttons; admin tabs for reports, ID checks and analytics.
  - ID verification screen (`app/verify-id.tsx`); delete account in Account.
  - Sun and weather on places (suncalc, Open-Meteo, cached), best time, crowd level, permit note.
  - Pro statistics screen; tracking calls; Arabic/English search synonyms for the new regions.
- **Section 9** – Business, launch and protection (all of it).

## ⚠️ Problems / decisions for the owner
- **The photo import has not run yet**: this cloud environment blocks Wikimedia Commons, Unsplash and Pexels. Run `npm run import:photos` on a computer with internet and the Supabase keys in `.env`, then commit `src/data/places_photos.json`. Until then places show an empty frame on phones.
- **Unsplash vs "no hotlinking"**: Unsplash's rules ask apps to load their images from Unsplash. The script stores copies; leave `UNSPLASH_ACCESS_KEY` empty if you'd rather not, Pexels allows copies.
- **Pinterest**: not used. Pins are mostly other people's photos without a reuse licence. Use only photos you own or have written permission for.
- **Gaviotta photos**: upload your real profile photo, portfolio and studio photos in the app (Pro → Portfolio).

## Suggestions
- Section 10.B: the subscription screen also holds the free-trial button, so with `SUBSCRIPTIONS_ENABLED=false` it stays reachable but shows only Basic and the free trial (no prices or buy buttons), instead of being hidden completely.
- Card carousels on Explore are large (420px tall): they use the full photo instead of the 400px thumbnail so they don't look blurry. Small lists and map previews use the thumbnail as asked.
