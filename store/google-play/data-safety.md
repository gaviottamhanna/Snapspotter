# Google Play: Data safety answers (version 1.0)

Play Console → your app → **Policy → App content → Data safety → Start**.
Based on the app as it is now. Crash reports (Sentry), usage analytics (PostHog) and store
subscriptions are **off** in this build, so they are not listed. If one of them is turned on later,
add it here and in the form (full details: STORE_PRIVACY.md).

## Page 1: Data collection and security

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Which of the following methods of account creation does your app support? | **Username and other authentication** (sign-in is email + code, no password) |
| Delete account URL | needed: a web page that explains how to delete the account (see below) |
| Do you provide a way for users to request that some or all of their data is deleted, without requiring them to delete their account? | **No** |

## Page 2: Data types

Tick only these. Leave everything else empty.

| Section | Tick |
|---|---|
| Location | **Precise location** |
| Personal info | **Name**, **Email address**, **User IDs**, **Phone number**, **Other info** |
| Photos and videos | **Photos** |
| Messages | **Other in-app messages** |
| App activity | **App interactions**, **Other user-generated content** |
| Device or other IDs | **Device or other IDs** |

## Page 3: For each data type

For **all** of them: **Collected: Yes. Shared: No. Processed ephemerally: No.**

| Data type | Required or optional? | Why is it collected? (tick) |
|---|---|---|
| Precise location | Users can choose (optional) | App functionality |
| Name | Required | App functionality, Account management |
| Email address | Required | App functionality, Account management |
| User IDs | Required | App functionality, Account management |
| Phone number | Required | App functionality, Account management |
| Other info (ID photo for photographer/studio verification) | Optional | Fraud prevention, security and compliance |
| Photos | Optional | App functionality |
| Other in-app messages | Optional | App functionality |
| App interactions (page views and WhatsApp taps for pro statistics, anti-spam limits) | Required | Analytics, App functionality, Fraud prevention, security and compliance |
| Other user-generated content (reviews, reports, listings, equipment ads) | Optional | App functionality, Fraud prevention, security and compliance |
| Device or other IDs (notification token) | Optional | App functionality |

Why "Shared: No": Supabase (database), Expo (notifications) and Google Maps work for us as service
providers, which Google does not count as sharing. Phone numbers that pros and sellers choose to show
for WhatsApp are part of what the app does, not sharing.

## Delete account URL

Google asks for a web link where people can ask to delete their account without opening the app.
The page only needs to say: open the app → Account → Delete my account, or email
snapspotter.app@gmail.com with the account's email and we delete it within 30 days.
This can be a section of the privacy policy page once it is published.
