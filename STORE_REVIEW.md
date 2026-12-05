# Store review: demo account and reviewer notes

Apple and Google test the app before approving it. They need an account that works and notes that
explain the app. This file says how to prepare both.

> **Keep the real password out of GitHub.** Write it only in App Store Connect ("App Review
> Information") and Play Console ("App access"), or fill in section 2 below in a copy on your
> computer that you don't commit. Never put it in the app's code.

## 1. Prepare the demo account (once, about 20 minutes)

SnapSpotter signs in with a 6-digit code sent by **email** (no password). The reviewers must be able
to read that email, so make a mailbox only for them:

1. Create a new free email account, e.g. `snapspotter.review@gmail.com` (or `review@your-domain`).
   Use a strong password that you don't use anywhere else. Turn **off** 2-step verification for
   this mailbox only (reviewers can't receive your SMS), or give an app password if your provider
   allows logging in with it on the web.
2. In the SnapSpotter app (production build), sign up with that email, name "App Review",
   phone `+961 70 000 000` (any number).
3. Choose roles **Explorer** and **Photographer**.
4. Create a small photographer page "Review Demo Photographer" with 2–3 of your own photos
   (not real customers), region Beirut, specialty Portrait. WhatsApp: your support number.
5. As admin, approve the page (Admin → review queue), so reviewers see a live page.
6. Do **not** make this account an admin.
7. Check you can log out and log in again with a code from that mailbox.

## 2. Login details (fill in, don't commit)

| | |
|---|---|
| App sign-in email | `____________________` |
| Mailbox website | `https://mail.google.com` (or your provider) |
| Mailbox password | `____________________` |
| Account roles | Explorer + Photographer (page already published) |

## 3. Notes for the reviewer (paste in the store forms)

**English**

> SnapSpotter helps people in Lebanon find photo locations, photographers, studios and content
> creators. Bookings and payments are NOT made in the app: users contact each other on WhatsApp
> ("Book on WhatsApp" button) and agree directly.
>
> Sign-in: open the app, tap "Log in", enter the email above. A 6-digit code is emailed; open the
> mailbox with the password above to read it. The account is a photographer with a published page.
>
> Things to try: Explore and the map (allow location for "near me"), a place page, a photographer
> page and "Book on WhatsApp" (opens WhatsApp), Account → Language (Arabic, right to left).
>
> User-generated content: new pages are approved by our team before they are public. Users can
> report pages, photos, reviews and messages, and block other users; content reported by several
> people is hidden until we review it (within 24 hours). Account → Help shows our contact email.
> Account → Delete account deletes the account and its data.
>
> Identity verification: photographers and studios upload an ID photo and a selfie, seen only by
> our verification team and deleted after the decision. You don't need to verify to test the app.
>
> Subscriptions (if enabled in this version): Photographer Pro $15/month, Studio Pro $25/month,
> with a one-time 2-month free trial per page, via Apple / Google in-app purchase.

**Arabic (optional, for the Arabic store listing)**

> يساعد SnapSpotter الناس في لبنان على إيجاد أماكن التصوير والمصوّرين والستوديوهات وصنّاع المحتوى.
> لا يتم الحجز أو الدفع داخل التطبيق: يتواصل المستخدمون عبر واتساب ويتفقون مباشرة.

## 4. Things reviewers often reject, and what we did

| Reason | Our answer |
|---|---|
| Can't sign in | Dedicated mailbox above; check it works the day you submit |
| User content without report/block | Report and block buttons on pages, photos, reviews, messages (Section 8) |
| No account deletion | Account → Delete account (Section 8) |
| Location permission text unclear | The permission messages say why (place pins, "near me") |
| Payments outside the app | Only for real-world services (photo shoots), which Apple allows (guideline 3.1.3(e)); digital features (Pro plans) use in-app purchase |
| Broken links | Privacy policy and terms must be published at a web address before submitting |
