# SnapSpotter

Discover places to shoot in Lebanon, and connect with photographers, studios, creators and location owners.
One codebase for **iPhone and Android**, built with React Native + Expo (TypeScript) and Google Maps.

## Run it on your phone

```bash
npm install
npx expo start
```

Install **Expo Go** from the App Store / Play Store and scan the QR code.
In development, the email verification code is **123456**.

## Guides for the owner

| File | What it covers |
|---|---|
| `SETUP_KEYS.md` | Creating each account and copying each key into `.env` |
| `PAYOUTS.md` | Bank details and tax forms for Apple and Google payouts |
| `PHOTOS.md` | Adding your own photos (from the phone or in bulk) |
| `LAUNCH_CHECKLIST.md` | Everything to do before publishing |
| `TESTING.md` | Automatic tests and the checklist for testing on real phones |
| `STORE_PRIVACY.md` | Answers for Apple App Privacy and Google Play Data safety |
| `STORE_REVIEW.md` | Demo account for Apple/Google reviewers and the reviewer notes |
| `BACKUPS.md` | Daily backups, your own weekly copies (`npm run backup:db`, `backup:photos`) and restoring |
| `PLAN.md` / `PROGRESS.md` | The full plan and what is done |

## Setup

### Keys
Copy `.env.example` to `.env` and fill it in (SETUP_KEYS.md). `npm run check-env` lists what is
missing. Without Supabase keys the app runs in **demo mode** on built-in sample data (code **123456**).
Keys are read in `app.config.ts` / `src/lib/config.ts`; every optional key just turns its feature off.

### Supabase
Install the Supabase CLI (<https://supabase.com/docs/guides/cli>), then in the project folder:

```bash
npx supabase login
npx supabase link --project-ref <your project ref>    # from the project URL
npx supabase db push                                  # applies supabase/migrations
npx supabase functions deploy send-push --no-verify-jwt
npx supabase functions deploy revenuecat-webhook --no-verify-jwt
npx supabase functions deploy delete-account
npx supabase secrets set REVENUECAT_WEBHOOK_AUTH=<a long random string>   # same value in RevenueCat → Webhooks
# optional: EXPO_ACCESS_TOKEN, RESEND_API_KEY and ADMIN_EMAIL_FROM (admin emails for reports)
```

Push notifications are sent every minute by pg_cron. In Supabase → **SQL Editor**, store two secrets once:

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<service role key>', 'service_role_key');
```

Turn on **Database → Backups** (daily backups need the Pro plan).

### Admins
Sign up in the app with your own account, then in Supabase → **SQL Editor**:

```sql
insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
```

Admin tools are in **Account → Admin dashboard**: approvals, Hidden Gems, **Pages and invites**.

### Builds
`npx eas build -p ios` / `-p android` (Expo, Apple Developer and Google Play accounts). Add the same
keys as EAS environment variables. Brand colours live in `src/theme.ts`; icons and splash are made
from the logo with `python3 scripts/make_assets.py <logo.jpg>`.

## Scripts

| Command | What it does |
|---|---|
| `npm run check-env` | Lists missing keys |
| `npm run seed` | Loads the sample places and the Gaviotta pages into Supabase |
| `npm run import:photos` | Real, credited place photos from Wikimedia Commons / Unsplash / Pexels |
| `npm run import:my-photos` | Your own photos from `photos/` (PHOTOS.md) |
| `npm run import:pages -- file.csv` | Unclaimed pages from a spreadsheet (`data/pages_template.csv`) |
| `npm run typecheck`, `npm test` | Type check and unit tests |
| `supabase/tests/run.sh` | Database rule tests on a local Postgres |

## Updates after launch

- **Small fixes** (texts, screens, bugs in the app's JavaScript): `npx eas update --channel production
  --message "Fix …"`. Phones download it in the background and use it the next time the app opens.
  No store review. Test first with `--channel preview` on a preview build.
- **Bigger changes** (a new native package, permissions, app icon, Expo SDK upgrade): raise `version`
  in `app.json` (e.g. 1.0.0 → 1.1.0), `npx eas build`, submit to the stores. Updates are only sent to
  builds with the same version, so an update can never break an older build.
- **Forcing old versions to update**: in Supabase → Table Editor → `app_settings` → `min_version`, set
  e.g. `{"ios": "1.1.0", "android": "1.1.0"}`. Phones below it show "Please update SnapSpotter" with a
  button to the store (`store_urls`; add the App Store link once the app is published). Only do this
  when the new version is live in **both** stores.

## Languages
All texts are in `src/i18n/en.json` and `src/i18n/ar.json` (Arabic with right-to-left layout and the
Cairo font). Add every new text to both files.

## Screens

| # | Screen | File |
|---|--------|------|
| 1 | Create your account | `app/(auth)/signup.tsx` |
| 2 | Verify your account | `app/(auth)/verify.tsx` |
| 3 | Choose how you'll use SnapSpotter | `app/(auth)/role.tsx` |
| 4 | Explore (home feed) | `app/(tabs)/explore.tsx` |
| 5 | Map | `app/map.tsx` |
| 6 | Search results | `app/search.tsx` |
| 7 | Place details | `app/place/[id].tsx` |
| 8 | Book a Photographer | `app/(tabs)/photographers.tsx` |
| 9 | Photographer profile | `app/photographer/[id].tsx` |
| 10 | Studio profile | `app/studio/[id].tsx` |
| 11 | Request a booking | `app/request/new.tsx`, `app/request/sent.tsx` |
| 12 | My Requests | `app/requests/` |
| 13 | Messages | `app/messages/` |
| 14 | Saved | `app/(tabs)/saved.tsx` |
| 15 | My Account | `app/(tabs)/account.tsx` |
| 16 | Create photographer profile | `app/pro/photographer.tsx` |
| 17 | Create studio profile | `app/pro/studio.tsx` |
| 18 | Manage portfolio (5-photo Basic limit) | `app/pro/portfolio.tsx` |
| 19 | Subscription & 2-month free trial | `app/pro/subscription.tsx` |
| 20 | Professional dashboard | `app/pro/dashboard.tsx` |
| 21 | Creator profile setup | `app/pro/creator.tsx` |
| 22 | Find Creators | `app/pro/creators.tsx` |
| 23 | Creator profile & collaboration invite | `app/creator/[id].tsx` (+ request form) |
| 24 | List a location | `app/location/new.tsx` |
| 25 | My Locations | `app/location/mine.tsx` |
| 26 | Admin dashboard | `app/admin.tsx` |

## Business rules (in `src/store/AppStore.ts`)

- Basic pages publish up to **5 photos** and can receive inquiries.
- **2-month free trial**: one per professional page, can only start once the page is published.
- After the trial without a subscription, the page stays live with the first 5 published photos; the rest become drafts.
- Prices: **$15/month** photographer, **$25/month** studio.
- Private locations can hide the exact address; the map then shows an approximate (~1 km) area.

## Real place photos

Sample places show real photos with credits, never random stock or faces. They come from
`npm run import:photos` (`scripts/import_place_photos.ts`):

- Search terms per place: `scripts/place_photo_queries.json` (`{ placeId, searchTerms }`).
- Wikimedia Commons first, keeping only CC0, CC BY, CC BY-SA and public domain, at least
  1200px wide, with no maps, logos, drawings, old scans or people as the subject. If Commons has
  fewer than 3, Unsplash (`UNSPLASH_ACCESS_KEY`) and then Pexels (`PEXELS_API_KEY`) are tried.
- Each photo is resized to 1600px plus a 400px thumbnail and uploaded to the public
  `place-photos` bucket (no hotlinking). Credits (author, licence, licence link, source page)
  go to `place_photos` and to `src/data/places_photos.json`.
- Places that already have photos are skipped; `--force` redoes them, `--dry-run` only searches,
  `--place <id>` limits the run. The end of the run lists places with fewer than 3 photos.
- Needs `EXPO_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env` (never commit it).
- Unsplash's guidelines ask apps to hotlink their images; storing copies conflicts with that,
  so only set `UNSPLASH_ACCESS_KEY` if your use fits their terms.

## Status

See PROGRESS.md.
