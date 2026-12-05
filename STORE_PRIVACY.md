# Store privacy answers (Apple App Privacy + Google Play Data safety)

These are the answers for the two privacy forms the stores ask for, based on what the app's code
actually does. Fill them in when you create the store listings (LAUNCH_CHECKLIST.md → 6).
**If you add a feature that collects something new, update this file and both forms.**

Short version for both stores:
- Data is **not sold** and **not used for advertising or tracking** across other apps or websites.
- Data is **encrypted in transit** (HTTPS to Supabase, Sentry, PostHog, RevenueCat).
- Users can **delete their account** in the app (Account → Delete account), which deletes their data.
- No ads, no ad SDKs, no tracking (so: no App Tracking Transparency prompt).

---

## 1. What the app collects

| Data | Why | Linked to the user? | Optional? | Where in the code |
|---|---|---|---|---|
| Name, email | Account, sign-in codes, support | Yes | No | sign-up (`app/(auth)/signup.tsx`) |
| Phone number | Account (also to send sign-in codes by SMS or WhatsApp through Twilio, if the person chooses); pros' WhatsApp number for "Book on WhatsApp" | Yes | Account phone: no. WhatsApp: optional | sign-up, pro forms, `contacts` table |
| Instagram username | Shown on pro pages | Yes | Yes | pro forms |
| Photos | Portfolio, studio and place photos the user uploads, profile photo | Yes | Yes | `src/lib/upload.ts` |
| ID photos and selfie | Identity verification of photographers and studios | Yes | Required for pros only | private `verifications` bucket; deleted after the decision |
| Precise location | Pinning a place listing ("use my current location"); "near me" on the map | Place pin: yes (it is the place's address). Near me: **not stored**, used on the phone only | Yes, asked when tapped | `app/location/new.tsx`, `app/map.tsx` |
| Messages and inquiries | Conversations between users | Yes | Yes | `messages`, `requests` tables |
| Reviews, reports, blocks | Trust and safety | Yes | Yes | `reviews`, `reports`, `blocks` |
| App activity | Pro statistics (views, WhatsApp/Instagram taps, saves, searches) and daily contact limits | Views and taps are counted per page; contact taps are logged with the user's account (anti-spam) | No | `analytics_events`, `reveal_contact` |
| Purchase history | Subscriptions (only when subscriptions are turned on) | Yes (RevenueCat app user id = account id) | — | `src/lib/purchases.ts` |
| Push token (device id) | Sending notifications | Yes | Yes (permission) | `push_tokens` |
| Crash data | Fixing crashes (Sentry, only if `SENTRY_DSN` is set) | No (no user id, no personal data: `sendDefaultPii: false`) | — | `src/lib/monitoring.ts` |
| Usage data (product analytics) | Understanding which screens are used (PostHog, only if `POSTHOG_KEY` is set) | No (random id per install) | — | `src/lib/monitoring.ts` |

Not collected: contacts list, calendar, health, financial info (card details stay with Apple/Google),
browsing history, audio, background location.

---

## 2. Apple — App Privacy ("Data types")

App Store Connect → your app → **App Privacy** → Get started. Answer **Yes, we collect data**.
For every type below: **Used for tracking: No**.

| Apple data type | Collected | Linked to identity | Purposes to tick |
|---|---|---|---|
| Contact Info → **Name** | Yes | Yes | App Functionality |
| Contact Info → **Email Address** | Yes | Yes | App Functionality |
| Contact Info → **Phone Number** | Yes | Yes | App Functionality |
| User Content → **Photos or Videos** | Yes | Yes | App Functionality |
| User Content → **Other User Content** (messages, reviews, reports, listings) | Yes | Yes | App Functionality |
| User Content → **Customer Support** (if users email you) | Yes | Yes | App Functionality |
| Identifiers → **User ID** | Yes | Yes | App Functionality |
| Identifiers → **Device ID** (push token) | Yes | Yes | App Functionality |
| Location → **Precise Location** | Yes (place pins) | Yes | App Functionality |
| Sensitive Info (government ID, for verification) | Yes | Yes | App Functionality |
| Purchases → **Purchase History** | Yes (if subscriptions are on) | Yes | App Functionality |
| Usage Data → **Product Interaction** | Yes | Yes (pro statistics, contact limits) | Analytics, App Functionality |
| Diagnostics → **Crash Data** | Yes (if Sentry is on) | No | App Functionality |
| Diagnostics → **Performance Data** | Yes (if Sentry is on) | No | App Functionality |

Notes for Apple:
- Apple's form has no "government ID" type: put ID photos under **Sensitive Info** and also
  **Photos or Videos**, and explain it in the review notes (STORE_REVIEW.md).
- Privacy Policy URL: required (publish the policy, LAUNCH_CHECKLIST.md → 4).

---

## 3. Google Play — Data safety

Play Console → your app → **Policy → App content → Data safety**.

General questions:
- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Do you provide a way for users to request that their data is deleted? **Yes** (in the app, and
  by email). Google also asks for a **web link** where people can ask for deletion without the app:
  use a page on your website or the support email (LAUNCH_CHECKLIST.md → 4).

Data types (for each: **Collected: yes, Shared: no**, Processed ephemerally: no unless noted):

| Google category → type | Required or optional | Purposes |
|---|---|---|
| Personal info → **Name** | Required | Account management, App functionality |
| Personal info → **Email address** | Required | Account management, App functionality |
| Personal info → **Phone number** | Required | Account management, App functionality |
| Personal info → **User IDs** | Required | Account management, App functionality |
| Personal info → **Other info** (government ID for verification) | Optional (pros only) | Fraud prevention, security, and compliance |
| Location → **Precise location** | Optional | App functionality |
| Photos and videos → **Photos** | Optional | App functionality |
| Messages → **Other in-app messages** | Optional | App functionality |
| Financial info → **Purchase history** | Optional (if subscriptions are on) | App functionality |
| App activity → **App interactions** | Required | Analytics, App functionality, Fraud prevention |
| App activity → **Other user-generated content** (reviews, reports) | Optional | App functionality, Fraud prevention |
| App info and performance → **Crash logs** | Required (if Sentry is on) | Analytics |
| App info and performance → **Diagnostics** | Required (if Sentry is on) | Analytics |
| Device or other IDs → **Device or other IDs** (push token) | Optional | App functionality |

"Shared" means sent to another company for **its own** use. Supabase, Sentry, PostHog, RevenueCat
and Expo push are **service providers** working for you, which Google does not count as sharing.
Phone numbers shown to other users when they tap "Book on WhatsApp" are part of the app's purpose
(the user chose to publish them), not sharing.

---

## 4. Apple's user-generated content rules (guideline 1.2)

Apple asks apps where people post content to have all of the following. Status in the app:

| Requirement | Status |
|---|---|
| Filter objectionable content / moderation | ✅ New pro pages and listings wait for admin approval (Admin → review queue); admins can hide content; content reported by 3 different people is hidden automatically until an admin checks it (database, `reports`) |
| A way to **report** content and users | ✅ "Report" at the bottom of every photographer, studio, creator and place page; in chats (⋯ menu) and by pressing and holding a message. Reasons: fake profile, scam, no-show, harassment, inappropriate photos, wrong location, other, with an optional note (`src/components/Safety.tsx`, `reports` table). Report button on reviews comes with the reviews screens |
| A way to **block** abusive users | ✅ "Block" on pages, places and in chats: blocked users can't message you or see your WhatsApp/Instagram, and their pages, places and chats disappear for you. Account → Blocked people lists them, with Unblock |
| Act on reports within 24 hours | ✅ Admin → Reports (dismiss, hide, warn, suspend, ban, history per person); admins get a notification for every report. You: check it every day |
| Published **contact** information | ✅ Account → Help and contact: support email, WhatsApp (if set) and FAQ in Arabic and English; also readable before signing in. Set `SUPPORT_EMAIL` / `SUPPORT_WHATSAPP` or change them in `app_settings.support` |
| Terms that forbid objectionable content | ✅ Terms of Use (Account → Terms), shown at sign-up |
| Account deletion in the app | ✅ Account → Delete my account: lists what is deleted, warns to cancel a store subscription first, type DELETE (or حذف) and confirm (`app/delete-account.tsx`, edge function `delete-account`) |

All lines are ✅. Before submitting, try each one once on a real phone (TESTING.md → Safety).
