# Setting up the keys (for the owner)

The app reads its keys from a file called `.env` in the project folder. This guide shows how to
create each account, find each key and paste it into `.env`. You don't need to know how to code.

**Before you start**
1. In the project folder, make a copy of `.env.example` and name the copy `.env`.
2. Open `.env` in any text editor (TextEdit on Mac: Format → Make Plain Text).
3. Each line looks like `NAME=`. Paste the key right after the `=` with no spaces or quotes.
4. When you're done, run `npm run check-env` to see which keys are still missing.

**Never** send `.env` to anyone, put it in a chat, or upload it. It is already excluded from GitHub.

| Service | What it's for | Cost | Needed? |
|---|---|---|---|
| Supabase | Accounts, database, photos | Free plan; Pro $25/month for daily backups | Yes |
| Google Maps | The map on phones | Free monthly credit (enough for a new app) | Yes for the map |
| RevenueCat | Pro subscriptions in the stores | Free until $2,500/month of revenue | Only when you sell Pro |
| Expo / EAS | Building the app, push notifications | Free plan | Yes to publish |
| Sentry | Crash reports | Free plan | Optional |
| PostHog | Usage statistics | Free up to 1 million events/month | Optional |
| Pexels | Extra place photos (import script) | Free | Optional |
| Unsplash | Extra place photos (import script) | Free | Optional (see note) |

Prices are what the services list today; check their pricing pages before you rely on them.

---

## 1. Supabase (accounts, database, photos)

1. Go to <https://supabase.com> → **Start your project** → sign up (GitHub or email).
2. Click **New project**. Name: `snapspotter`. Choose a strong database password and save it in
   your password manager. Region: **Europe (Frankfurt)** (closest to Lebanon). Click **Create new project**.
3. Wait about 2 minutes. Then open **Project Settings** (gear icon, bottom left) → **API** (or **Data API** / **API Keys**).
4. Copy **Project URL** → paste after `EXPO_PUBLIC_SUPABASE_URL=`.
5. Copy the **anon / public** key → paste after `EXPO_PUBLIC_SUPABASE_ANON_KEY=`.
6. Copy the **service_role** key (click **Reveal**) → paste after `SUPABASE_SERVICE_ROLE_KEY=`.
   This key can read and change everything: it is only for the scripts on your computer.
7. Set up the database (once): see README → "Supabase" (it runs the files in `supabase/migrations`).

## 2. Google Maps (the map on iPhone and Android)

1. Go to <https://console.cloud.google.com> and sign in with your Google account.
2. Top bar → project menu → **New project** → name it `SnapSpotter` → **Create**.
3. Left menu → **Billing** → link a card. (Google asks for one even for the free credit.)
4. Left menu → **APIs & Services** → **Library**. Search and click **Enable** for:
   **Maps SDK for iOS** and **Maps SDK for Android**.
5. **APIs & Services** → **Credentials** → **+ Create credentials** → **API key**. Do it twice (one per phone type).
6. Click the first key → name it `iOS app` →
   - **Application restrictions**: **iOS apps** → **Add** → `com.gaviotta.snapspotter`
   - **API restrictions**: **Restrict key** → tick **Maps SDK for iOS** → **Save**
   - Copy the key → paste after `GOOGLE_MAPS_IOS_KEY=`.
7. Click the second key → name it `Android app` →
   - **Application restrictions**: **Android apps** → **Add** → package `com.gaviotta.snapspotter`
     and the SHA-1 fingerprint (run `npx eas credentials` → Android → it shows the SHA-1)
   - **API restrictions**: **Restrict key** → tick **Maps SDK for Android** → **Save**
   - Copy the key → paste after `GOOGLE_MAPS_ANDROID_KEY=`.
8. Optional but recommended: **Billing** → **Budgets & alerts** → **Create budget** of $10 so you get an email if usage grows.
9. Recommended: a daily cap, so a bug or abuse can never run up a bill. **APIs & Services** → **Maps SDK
   for Android** → **Quotas** → "Map loads per day" → edit → `20000`. Same for **Maps SDK for iOS**.
   (Maps on phones are free today; the cap only matters if Google's prices change.)

## 2b. Sign-in emails and anti-spam limits (Supabase)

The sign-in codes are sent by email. Supabase's built-in sender only sends **a few emails per hour**,
which is fine for testing but not for launch.

1. Get an email sending service (free plans are enough at first): for example **Resend**
   (<https://resend.com>, 3,000 emails/month free) or **Brevo**. Add your domain there and follow their
   steps to verify it (they give you DNS records to add where you bought the domain).
2. Supabase → **Authentication** → **Emails** → **SMTP Settings** → turn on **Enable custom SMTP** and fill
   in the host, port, user and password the service gives you. Sender: `SnapSpotter <hello@your-domain>`.
3. Supabase → **Authentication** → **Rate Limits**: set
   - Emails sent per hour: **60** (raise it when you have more users)
   - Sign-ups and sign-ins per 5 minutes (per IP): **30**
   - Token verifications per 5 minutes (per IP): **30**
4. Supabase → **Authentication** → **Providers** → **Email**: "Email OTP expiration" **900** seconds
   (15 minutes).

These match `supabase/config.toml`. Messages, inquiries, reports, reviews and new listings have their
own limits inside the database (`supabase/migrations/20261205001000_rate_limits.sql`), nothing to set.

## 2c. Codes by WhatsApp (Meta WhatsApp Business, no Twilio)

The app offers **Email** and **WhatsApp** codes (SMS was removed on 9 Dec 2026: Twilio could not reach
Lebanese numbers). WhatsApp codes go through Meta's WhatsApp Business API and the server function
`send-whatsapp-code` (already deployed). Nothing goes in the app or in `.env`.

1. **business.facebook.com** → create a business account "SnapSpotter".
2. **developers.facebook.com** → **Create app** → type **Business** → add the **WhatsApp** product.
3. **Phone number**: WhatsApp → **API setup** → **Add phone number**. Use a number that is NOT on WhatsApp
   or WhatsApp Business (for example the new Whish number, before installing WhatsApp on it). Display
   name: **SnapSpotter**. Copy the **Phone number ID** (a long number, not the phone number itself).
4. **Template**: WhatsApp Manager → **Message templates** → **Create** → category **Authentication** →
   name `snapspotter_code`, language **English**, with the **Copy code** button → submit (usually
   approved quickly).
5. **Payment**: WhatsApp Manager → **Payment settings** → add a card. Each code is charged (see Meta's
   WhatsApp pricing for Lebanon, "Authentication").
6. **Token**: Business settings → **Users → System users** → **Add** (Admin) → **Assign assets**: the app
   and the WhatsApp account (full control) → **Generate token** with `whatsapp_business_messaging` and
   `whatsapp_business_management`, expiry **Never**. Copy it.
7. **Supabase → Authentication → Hooks** → **Add hook** → **Send SMS hook** → type **HTTPS** → URL
   `https://xfzirpvpsnpabtssdnxa.supabase.co/functions/v1/send-whatsapp-code` → **Generate secret** → copy
   the secret (starts with `v1,whsec_`) → **Create**.
8. **Supabase → Edge Functions → Secrets** → add: `WHATSAPP_TOKEN` (step 6), `WHATSAPP_PHONE_ID` (step 3),
   `SEND_SMS_HOOK_SECRET` (step 7). Optional: `WHATSAPP_TEMPLATE` if the template has another name,
   `WHATSAPP_LANG` if it is not English (`ar` for Arabic). Never paste these in a chat.
9. **Supabase → Authentication → Sign In / Providers → Phone** → turn on **Enable phone provider**
   (the hook sends the codes, so no SMS provider keys are needed) → "SMS OTP expiry" **900**, length **6**.
10. Try it: Log in → **WhatsApp** → your number. The code arrives from "SnapSpotter" on WhatsApp.

Note: Meta limits how many people an unverified business can message a day; for more, Meta asks to
verify the business (Business settings → Security center).

## 2c-old. Codes by SMS and WhatsApp (Twilio) – not used

People choose how they get their 6-digit code: **Email**, **SMS** or **WhatsApp**. Email works with the
steps above. SMS and WhatsApp need a **Twilio** account; until it is connected the app tells people
"Codes by SMS and WhatsApp aren't available yet. Please choose Email." No Twilio key goes in the app
or in `.env` for the app: you paste them in Supabase only.

Cost: Twilio charges per code sent (a small fee per successful check plus the SMS or WhatsApp
message). SMS to Lebanese numbers costs noticeably more than WhatsApp. Check the prices for Lebanon on
<https://www.twilio.com/en-us/verify/pricing> before launch.

1. Go to <https://www.twilio.com>, **Sign up**, then **Upgrade** the account (a trial account can only
   send to numbers you verified yourself).
2. Twilio Console → **Verify** → **Services** → **Create new** → name `SnapSpotter`, tick **SMS** and
   **WhatsApp**, code length **6**. Copy the **Service SID** (starts with `VA`).
3. **WhatsApp** needs a WhatsApp sender approved by Meta: Twilio Console → **Messaging** → **Senders** →
   **WhatsApp senders** → **Create new sender** and follow the steps (a Facebook Business account and a
   phone number that is not already on WhatsApp; approval can take a few days). Then in your Verify
   service → **WhatsApp** → choose that sender.
4. **Stop SMS fraud** (important): Twilio Console → **Verify** → **Settings** → **Geo permissions**: turn
   on only Lebanon and the countries in the app's country list (+1, +33, +44, +49, +61, +966, +971, +974,
   +965, +20, +962, +90). Turn on **Fraud Guard** if offered.
5. On the Twilio Console home page copy the **Account SID** and **Auth Token**.
6. Supabase → **Authentication** → **Sign In / Providers** → **Phone** → turn on **Enable phone provider**,
   SMS provider **Twilio Verify**, paste Account SID, Auth Token and the Verify Service SID → **Save**.
   "SMS OTP expiry": **900** seconds, "SMS OTP length": **6**.
7. Supabase → **Authentication** → **Rate Limits** → **SMS messages sent per hour**: **30** to start
   (raise it as you grow).
8. Try it on your phone: Log in → **SMS** → your number, then **WhatsApp**.

Note: an account made with a phone code and one made with an email are separate. People log in the
way they signed up; SMS and WhatsApp always reach the same account (both use the phone number).

## 2d. Google Places (the "Studios, photographers & heritage" map)

The photo map (Map → the aperture button) loads photography studios, photographers and heritage sites
from Google Places. The key is read from an environment variable **on the server** (`GOOGLE_PLACES_KEY`),
so it is never inside the app and can't be copied from it.

1. Google Cloud console (same project as the maps) → **APIs & Services** → **Library** → enable
   **Places API (New)**.
2. **Credentials** → **+ Create credentials** → **API key**. Click it → **API restrictions** → **Restrict
   key** → tick only **Places API (New)** → **Save**. (No app restriction: only the server uses it.)
3. **Quotas** for Places API (New): set a daily cap (for example 500 requests a day) so a bug can't run up
   a bill. The app asks Google about 12 times per refresh and keeps the answer a day.
4. Put the key on the server (Terminal, in the project folder):
   `npx supabase secrets set GOOGLE_PLACES_KEY=<your key>` then `npx supabase functions deploy places-search`.
5. Open the app → Map → the aperture button: studios (purple), photographers (blue) and heritage sites
   (brown) appear. Until the key is set the map says it isn't switched on yet.

## 2e. Google Cloud Vision (automatic photo check)

Every photo people upload can be checked for nudity and violence before it is shown (Admin → Photo
checks). The check uses Google Cloud Vision **SafeSearch**; the first 1,000 photos a month are free, then
about $1.50 per 1,000. The key stays **on the server** (`GOOGLE_VISION_KEY`).

1. Google Cloud console (same project) → **APIs & Services** → **Library** → enable **Cloud Vision API**.
2. **Credentials** → **+ Create credentials** → **API key** → **Restrict key** → only **Cloud Vision API** → **Save**.
3. **Quotas** for Cloud Vision API: set a daily cap (for example 2,000 requests a day).
4. Terminal, in the project folder:
   `npx supabase secrets set GOOGLE_VISION_KEY=<your key>` then
   `npx supabase functions deploy moderate-photo --no-verify-jwt`.
   (The database calls the function with the service key from Vault, the same `project_url` and
   `service_role_key` secrets as push notifications: README → Push notifications.)
5. In the app: Account → Admin → **Photo checks** → switch on **Check new photos automatically**.
   Upload a test photo: it shows "Being checked" on your Portfolio for a few seconds, then goes public.
   Photos Google marks as likely nudity or violence stay hidden and wait for you there (Approve / Remove).
   If the check fails (no key, Google down), the photo also waits there after 10 minutes.

## 2g. Anthropic (AI first drafts in Admin → Photo guide) – optional

Without it you can still write Photo guide articles by hand.
1. Go to console.anthropic.com → sign in → **Settings → Billing**: add a card and a small amount of credit, and set a monthly limit.
2. **API keys** → **Create key** → name it "SnapSpotter photo guide" → copy it (it is shown once).
3. Supabase dashboard → your project → **Edge Functions → Secrets** → **Add new secret**:
   name `ANTHROPIC_API_KEY`, value = the key → **Save**. Never paste the key in a chat or in the code.
4. In the app: Account → Admin → Photo guide → New article → write a topic → **Write a draft**.

## 2f. Website and public pages (snapspotter.app)

Every live photographer, studio and place gets a public web page with a short link made from its
name: `snapspotter.app/p/rami-haddad`, `snapspotter.app/place/batroun-old-port`. Pros find theirs in
the Pro dashboard ("Your public page") to put in their Instagram bio. Google can find these pages
(there is a `sitemap.xml`), and on a phone with the app the same link opens the app.

You need the domain `snapspotter.app` (any registrar, ~$15/year) and a free Netlify account.

1. Server function (Terminal, project folder):
   `npx supabase secrets set PUBLIC_SITE_URL=https://snapspotter.app`
   `npx supabase functions deploy public-page --no-verify-jwt`
2. `npm run site:redirects` (writes `public/_redirects` from `EXPO_PUBLIC_SUPABASE_URL` in `.env`), and
   `npm run legal:web` (privacy and terms pages).
3. <https://app.netlify.com/drop> → drag the **public** folder → it gives a site address. Then
   **Domain management** → **Add a domain** → `snapspotter.app` and follow the DNS steps Netlify shows at
   your registrar. HTTPS is switched on by Netlify.
4. Check: open `https://snapspotter.app/sitemap.xml` and one page link from it.
5. App links (so the links open the app):
   - **iOS**: Apple Developer → **Membership** → copy the **Team ID** →
     `npx supabase secrets set APPLE_TEAM_ID=<Team ID>`.
   - **Android**: Play Console → your app → **Setup** → **App signing** → copy the **SHA-256** of the
     app signing key → `npx supabase secrets set ANDROID_SHA256=<SHA-256>` (two keys? separate with a comma).
   - Once the app is in the App Store: `npx supabase secrets set APP_STORE_URL=https://apps.apple.com/app/id…`
     (adds the App Store button on the pages).
   - Check `https://snapspotter.app/.well-known/apple-app-site-association` and
     `https://snapspotter.app/.well-known/assetlinks.json` show your values. The app build already asks for
     these links (`app.config.ts`); a new build is needed once, after this step.
6. Google: <https://search.google.com/search-console> → add `snapspotter.app` → **Sitemaps** → `sitemap.xml`.

## 3. Expo / EAS (building the app and push notifications)

1. Sign up at <https://expo.dev/signup>.
2. On your computer, in the project folder, run `npx eas login`, then `npx eas init`.
3. Done (8 Dec 2026): the project **SnapSpotter** exists on expo.dev and its Project ID
   (`82368bb8-7c98-47c3-a090-1e092e846a5c`) is already in `app.config.ts`. `npx eas init` just confirms it.
4. For cloud builds, add the same keys on expo.dev → your project → **Environment variables**
   (EAS builds don't read your `.env` file). Mark the Supabase service role key as **Secret**, or better, don't add it at all: the app doesn't need it.

## 4. RevenueCat (Pro subscriptions) – only when you're ready to sell

Do this after your Apple and Google developer accounts and bank details are ready (see PAYOUTS.md).

1. Sign up at <https://app.revenuecat.com/signup>. **Create new project** → `SnapSpotter`.
2. **+ Add app** → **App Store** → bundle ID `com.gaviotta.snapspotter` (it asks for an App Store Connect
   in-app purchase key; RevenueCat's screen links to Apple's steps).
3. **+ Add app** → **Play Store** → package `com.gaviotta.snapspotter` (it asks for a Google service account; follow the link on that screen).
4. In App Store Connect and Google Play Console, create these products (owner's prices, 9 Dec 2026;
   the ids are in `src/lib/plans.ts`). The 2 free months are given by the app itself, so no store trial.
   - Monthly subscriptions: `snapspotter_photographer_starter` ($15), `snapspotter_photographer_plus` ($25),
     `snapspotter_photographer_premium` ($40), `snapspotter_studio_starter` ($25), `snapspotter_studio_plus` ($35),
     `snapspotter_studio_premium` ($50).
   - One-time purchases: `snapspotter_photographer_sell_unlock` and `snapspotter_studio_sell_unlock` ($10, selling
     during the free months), `snapspotter_listing_post` ($5, one house or boat post, can be bought again).
5. In RevenueCat: **Products** → import them. **Entitlements** → create `photographer_pro` and `studio_pro`,
   attach one product to each.
6. **API keys** (left menu) → copy the **App Store** public key (starts with `appl_`) → `REVENUECAT_IOS_KEY=`;
   copy the **Play Store** public key (starts with `goog_`) → `REVENUECAT_ANDROID_KEY=`.
7. Change `SUBSCRIPTIONS_ENABLED=false` to `SUBSCRIPTIONS_ENABLED=true`.

## 5. Sentry (crash reports) – optional

1. Sign up at <https://sentry.io/signup/> (free **Developer** plan).
2. **Create project** → platform **React Native** → name `snapspotter` → **Create project**.
3. Copy the **DSN** it shows (looks like `https://…@….ingest.sentry.io/…`) → paste after `SENTRY_DSN=`.
   (Later: **Settings** → **Projects** → snapspotter → **Client Keys (DSN)**.)
4. For readable crash reports from store builds: **Settings** → **Auth Tokens** → **Create New Token** →
   paste after `SENTRY_AUTH_TOKEN=`; put your organisation slug in `SENTRY_ORG=` and `snapspotter` in `SENTRY_PROJECT=`.

## 6. PostHog (usage statistics) – optional

The app already has its own statistics for pros and admins. PostHog is extra.
1. Sign up at <https://eu.posthog.com/signup> (EU hosting).
2. After creating the project, go to **Settings** → **Project** → copy **Project API key** (starts with `phc_`)
   → paste after `POSTHOG_KEY=`. Leave `POSTHOG_HOST=https://eu.i.posthog.com`.

## 7. Pexels and Unsplash (extra place photos) – optional

Only used by `npm run import:photos` when Wikimedia Commons has fewer than 3 good photos of a place.
- **Pexels**: <https://www.pexels.com/api/> → **Get started** → sign in → fill in the short form →
  copy **Your API key** → `PEXELS_API_KEY=`.
- **Unsplash**: <https://unsplash.com/developers> → **Register as a developer** → **Your apps** →
  **New Application** → accept the terms → copy **Access Key** → `UNSPLASH_ACCESS_KEY=`.
  Note: Unsplash's rules ask apps to show photos from Unsplash's own servers, while our import keeps
  copies. Leave this key empty if you'd rather avoid that (Pexels allows copies).

---

## Check

Run `npm run check-env`. It shows ✓ for each key that is set and ✗ for missing ones, without showing the keys.
