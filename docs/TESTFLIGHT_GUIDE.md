# SnapSpotter: putting the iPhone app on TestFlight

A guide for the person who uploads the iOS build. The app is already finished and live on Android.
Every iOS setting is in the project, and the builds run in the cloud (Expo EAS), so **no Mac is
needed**.

## 1. The app

| | |
|---|---|
| App name | SnapSpotter |
| Bundle ID | `com.gaviotta.snapspotter` |
| Version | 1.0.0 (build number goes up by itself) |
| Built with | Expo SDK 58 / React Native, TypeScript |
| Expo project | `gaviottas-studios/snapspotter` on expo.dev |
| Code | GitHub `gaviottamhanna/Snapspotter`, branch `main` |
| Build profile | `production` (in `eas.json`, channel `production`) |
| Languages | English and Arabic (right to left) |
| Encryption | `ITSAppUsesNonExemptEncryption = false` is already set, so there is no export question |

The app's keys (Supabase, etc.) are saved as **EAS environment variables** on expo.dev. They are
not in the code, and you don't need them: the cloud build reads them by itself.

## 2. What you need before you start

1. **An Apple Developer account that is active.** It costs $99 a year. The app is published under
   the name on this account. If you use a different account from the owner's, we can move the app
   to the owner's account later with Apple's "App Transfer".
2. **Access to the Expo project.** The owner adds you on expo.dev → organization
   `gaviottas-studios` → Members, with the **Developer** role.
3. A computer with Node.js 20 or newer (Windows, Mac or Linux).

## 3. Steps

```bash
git clone https://github.com/gaviottamhanna/Snapspotter.git
cd Snapspotter
npm install
npx eas-cli login                      # your expo.dev account (added to gaviottas-studios)

# Build in the cloud and send it straight to App Store Connect / TestFlight:
npx eas-cli build --platform ios --profile production --auto-submit
```

During the build, EAS asks you to **log in to your Apple account**. Say **Yes** when it offers to
create the certificate, the provisioning profile and the push key. EAS keeps them on expo.dev.

* If the app doesn't exist in App Store Connect yet, `--auto-submit` creates it with the bundle ID
  `com.gaviotta.snapspotter`.
* The build takes about 20–30 minutes. Apple then processes it for another 10–30 minutes before
  it shows in **App Store Connect → SnapSpotter → TestFlight**.

To send a build that is already made: `npx eas-cli submit --platform ios --latest`.

## 4. TestFlight: text to paste

**App Store Connect → TestFlight → Test Information**

**Beta App Description**

> SnapSpotter helps people in Lebanon find photo locations, photographers, studios, film makers and
> content creators. You can explore places on a map, see photographers' work, and contact them on
> WhatsApp. Bookings and payments are not made in the app. Available in English and Arabic.

**What to Test**

> Please try: Explore and the map (allow location to see places near you), choosing a region and a
> village, opening a place page, opening a photographer page and tapping "Book on WhatsApp",
> creating an account with your email (a 6-digit code is sent to you), and switching the language
> to Arabic in Account → Language. Tell us about anything that crashes, looks wrong or is unclear.

**Feedback Email:** the owner's support email.

**Testers**

* **Internal testing** (up to 100 people on the developer team): no Apple review. They can install
  as soon as the build is processed.
* **External testing** (up to 10,000 people, with a public link): needs a short Beta App Review,
  usually within a day. Fill in "Beta App Review Information" with the demo account and notes in
  `STORE_REVIEW.md`. The account's password never goes into GitHub.

## 5. Good to know

* Small code fixes reach installed phones without a new build (EAS Update, channel `production`).
* Push notifications on iOS need the push key that EAS creates in step 3. Say **Yes** to it.
* Questions about the app's content or features go to the owner, Gaviotta Mhanna.
