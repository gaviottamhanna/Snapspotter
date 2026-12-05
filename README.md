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

## Before publishing to the stores

1. **Google Maps keys**: create keys in Google Cloud (Maps SDK for Android and Maps SDK for iOS) and put them in `app.json`
   (`ios.config.googleMapsApiKey`, `android.config.googleMaps.apiKey`).
2. **Brand**: colors come from the SnapSpotter logo and live in `src/theme.ts`. Icons, splash and `assets/logo.png` are generated from the logo with `python3 scripts/make_assets.py <logo.jpg>`.
3. **Admin**: add your email to `ADMIN_EMAILS` in `src/store/AppStore.ts`.
4. **Builds**: `npx eas build -p ios` / `-p android` (needs an Expo account, an Apple Developer account and a Google Play account).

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

## Current status and next steps

All screens work end-to-end, with data stored **on the device** (sample Lebanese places, photographers, studios and creators in `src/data/mock.ts`).
To launch with real users, the next step is a backend:

- **Accounts and email codes**, **database**, **photo storage** and **real-time messages** (e.g. Supabase or Firebase).
- **Subscriptions**: Apple and Google generally require their in-app purchase systems for digital subscriptions; RevenueCat makes this simpler.
- **Push notifications** for new requests, offers and messages.
- Arabic translations for the language switch.
