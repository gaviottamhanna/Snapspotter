# Testing SnapSpotter

## 1. Automatic tests (on a computer)

| Command | What it checks |
|---|---|
| `npm run typecheck` | The code has no type mistakes |
| `npm test` | Small helpers: phone numbers, invites, photo import, CSV import, keys check |
| `npm run test:app` | App flows: sign-up / log-in, creating a pro page, the 5-photo limit, trial and subscription rules, WhatsApp and Instagram buttons, language switch, report / block / unblock, delete account |
| `npm run check-i18n` | Every text exists in English and Arabic |
| `npm run test:db` | Database rules (needs a local Postgres, see README) |
| `npm run test:all` | `npm test`, `test:app` and `check-i18n` together |

Run `npm run test:all` before every build you send to testers.

## 2. Manual checklist on real phones

Do the whole list on **one iPhone and one Android phone**. Do it once in **English** and once in
**Arabic** (Account → Language). Use a build from `npx eas build --profile preview` (or TestFlight /
Google closed testing), not Expo Go: maps, purchases and notifications only work in a real build.

Tick each line. If something fails, write down: phone, language, what you did, what you expected,
what happened, and a screenshot.

### Getting started
- [ ] Map → aperture button: the photo map opens on Lebanon; no shops or restaurants from Google; studios purple, photographers blue, heritage brown; Studios | Photographers | Heritage | All filter; tapping a marker shows name, address, rating and Get directions (opens Google Maps); works in Arabic too
- [ ] First launch follows the phone's language (Arabic phone → Arabic app, right to left)
- [ ] English / العربية switch on the sign-up screen changes the language right away
- [ ] Sign up with name, email, phone (+961) → code arrives by email → app opens
- [ ] Sign up choosing **SMS**: the code arrives by text to the phone number (try 03… and 70… numbers) → app opens
- [ ] Sign up choosing **WhatsApp**: the code arrives on WhatsApp → app opens; "Wrong number? Change it" goes back to the form
- [ ] Log in with **SMS** and with **WhatsApp** using the same phone: both open the same account
- [ ] Before Twilio is connected (SETUP_KEYS.md 2c): choosing SMS or WhatsApp says the codes aren't available yet and to choose Email
- [ ] Wrong code is refused with a clear message; "resend code" waits before it can be pressed again
- [ ] Choose roles (explorer, photographer, studio, place owner, creator)
- [ ] Log out, log in again with the email code
- [ ] Privacy and Terms open from the sign-up screen

### Exploring
- [ ] Explore: feeds (For you, New, Free, For rent), hidden gems, region filter
- [ ] Search in English ("rooftop beirut"), Arabic ("روفتوب بيروت", "قلعة") and Arabizi ("3anjar")
- [ ] Map: places, photographers and studios layers; pins open the right page; "near me" asks for location
- [ ] Place page: photos swipe (also in Arabic), photo credit opens the source, directions open Maps, share works
- [ ] Place name and description show in Arabic when the app is in Arabic
- [ ] Save and unsave a place, a photographer and a studio; they appear in Saved

### Contacting
- [ ] "Book on WhatsApp" opens WhatsApp with the number and a ready message in the app language
- [ ] Instagram button opens the Instagram app (or the website if not installed)
- [ ] Signed out: tapping WhatsApp asks you to sign in
- [ ] Send an inquiry; the pro receives a push notification and sees it in Requests
- [ ] Messages: send and receive; the Send arrow points the right way in Arabic

### Pro pages
- [ ] Create a photographer page: profile photo, bio, regions, specialties, packages, WhatsApp, Instagram
- [ ] Add photos (several at once); only 5 are published on Basic, the 6th is a draft
- [ ] Reorder photos, choose a cover, delete a photo
- [ ] Send for review → admin approves → page is live and visible to others
- [ ] Start the free trial after publishing: more photos can be published; trial can't be started twice
- [ ] Subscription screen: with subscriptions off, only Basic and the trial show (no prices)
- [ ] Studio page, creator page, location listing (with the optional Arabic name and description)
- [ ] Portfolio → Watermark: pick your name, then open your page: "© your name" sits in the corner of each portfolio photo; on the web, right-click on a photo shows no "Save image"
- [ ] A photographer or studio page → Share shoot details: pick a place, type a time, Send on WhatsApp: the message has the name, the page link, the place and the time

### Places: light and weather
- [ ] A place page shows sunrise, golden hours, sunset and blue hours; compare today's sunset with your phone's weather app (Lebanon time)
- [ ] Pick another day: times change; days within a week show the forecast (clouds %, rain %, wind)
- [ ] Turn on airplane mode, open a place you opened before: the last forecast still shows; a new place says the forecast is unavailable, sun times still show
- [ ] The compass sun points roughly where the sun really is (stand outside, face north)

### Safety
- [ ] First launch (or after reinstalling): the notice about military sites shows once; "I understand" closes it for good
- [ ] Location form / Admin → Edit visitor info: tap a warning chip (army, private, permit, drone): it fills the English and Arabic warning; tap again to remove
- [ ] A place with a warning: the warning shows in red above Get directions, and tapping Get directions shows it again first
- [ ] Report a page and a place (button at the bottom): pick a reason, add a note, "Thank you" appears
- [ ] In a chat: ⋯ → Report; press and hold one of their messages → report it
- [ ] Block from a page and from a chat: the page / chat disappears; on the other phone, that person can't message you or see your WhatsApp
- [ ] Account → Blocked people lists them; Unblock brings their page back
- [ ] Report a review (once the reviews screens are built, Section 8)
- [ ] Account → Delete my account: Delete stays grey until you type DELETE (or حذف); after confirming you are signed out, and logging in with the same email starts a new empty account

### Admin (with an admin account)
- [ ] Review queue: approve / reject pages and listings
- [ ] Photo checks (after SETUP_KEYS.md 2e): switch on; upload a photo: "Being checked" on your Portfolio, then public in a few seconds; a flagged photo waits (blurred) under Photo checks: Approve shows it, Remove deletes it
- [ ] Search names: add "الروشة" → "pigeon rocks"; Search for الروشة finds Raouche; remove it. Search "3anjar", "batroon", "7amra" find Anjar, Batroun, Hamra
- [ ] Public pages (after SETUP_KEYS.md 2f): Pro dashboard → Your public page shows snapspotter.app/p/…; open it in a computer browser: name, photos, rating, Open in the app; on a phone with the app, the link opens the page in the app; a place's Share includes its link; Arabic browser → Arabic page
- [ ] Claim a page from an invite after signing up by email: the phone step sends a code; Claim this page stays grey until the phone is confirmed; the ID step links to the ID check
- [ ] Pages and invites: create an unclaimed page, send the invite on WhatsApp, open the link on another phone, claim, approve the claim

### Arabic and right to left (in Arabic)
- [ ] Every screen reads from right to left: titles, lists, chips, tab bar
- [ ] Back arrows and chevrons point the right way; swiping back works from the right edge (iPhone)
- [ ] Text boxes start on the right; email, phone and Instagram boxes stay left to right
- [ ] Names in Latin letters, phone numbers and prices like $150 don't jumble the sentence
- [ ] No English left on any screen (except names people typed themselves)
- [ ] Arabic letters are not cut at the top or bottom (titles, buttons, chips)

### Weak internet and offline
Use a slow network (iPhone: Settings → Developer → Network Link Conditioner "3G" or "Very Bad
Network"; Android: Developer options or a weak signal area).
- [ ] Explore and place photos load (small photos first, then full size); nothing freezes
- [ ] Turn on airplane mode: the "offline" bar shows; saved places and already-seen pages still open
- [ ] While offline: save a place, edit your profile, send a message → they wait and go out when back online
- [ ] While offline, WhatsApp / contact shows a clear "you're offline" message
- [ ] Turn airplane mode off: pending changes are sent (Account shows nothing waiting)

### Other
- [ ] Push notifications arrive with the app closed, and tapping opens the right screen
- [ ] Rotate is locked to portrait; app works on a small phone (iPhone SE) and a large one
- [ ] Large text (phone accessibility setting) doesn't break buttons
- [ ] With dark mode on the phone, the app stays in its light design and stays readable
- [ ] App update prompt shows when the minimum version is raised (once built, Section 12)
