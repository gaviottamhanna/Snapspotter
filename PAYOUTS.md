# Getting paid by Apple and Google (for the owner)

When someone buys a Pro subscription, Apple or Google collects the money, keeps their fee
(usually 15% for small developers in their first year, through Apple's Small Business Program and
Google's 15% tier), and sends you the rest by international bank transfer, in USD, once a month.

The app works without this: subscriptions stay off (`SUBSCRIPTIONS_ENABLED=false`) and pros keep the
**Basic plan** and the **2-month free trial**. Turn subscriptions on once the steps below are done.

> This is a checklist to help you prepare, not financial, tax or legal advice. Rules change; check
> the current requirements on Apple's and Google's sites and with your bank or accountant.

---

## 1. Apple – App Store Connect → Agreements, Tax, and Banking

Where: <https://appstoreconnect.apple.com> → **Business** (older accounts: **Agreements, Tax, and Banking**).
You need an Apple Developer Program membership first ($99/year): <https://developer.apple.com/programs/enroll/>.

1. **Paid Apps Agreement** → **View and Agree to Terms** (the account holder must do this).
2. **Bank account** → **Add Bank Account**. Apple asks for:
   - Bank country (Lebanon)
   - **Account holder name**: exactly as the bank has it (your name, or the company's name)
   - **Account type** (checking / current, savings)
   - **Bank name** and **SWIFT / BIC code** (Apple usually looks up the bank by SWIFT)
   - **IBAN** (Lebanese IBANs start with `LB` and have 28 characters) or account number
   - **Account currency**: choose **USD**
   - Bank address and sometimes a contact person at the bank
3. **Tax forms** → **U.S. Tax Forms**: as a person or company outside the US, you fill in
   **W-8BEN** (individual) or **W-8BEN-E** (company) online. It asks for your name, country, address and a
   foreign tax ID (your Lebanese tax number, if you have one).
4. **Contacts**: add finance and legal contacts (can be you).
5. Status must show **Active** before subscriptions can be sold.

Apple pays about 33 days after the end of each Apple fiscal month, once you pass the minimum payment amount.

## 2. Google – Play Console → Payments profile

Where: <https://play.google.com/console> → **Settings** (gear) → **Payments profile**.
You need a Google Play developer account first ($25 one-time): <https://play.google.com/console/signup>.

1. **Create payments profile** (or link an existing Google payments profile). Choose
   **Individual** or **Organization**. Name and address must match your ID / company papers.
2. **Merchant account**: Play Console → **Monetization setup** shows if your country can sell.
   **Check first that Lebanon is on Google's list of countries where developers can sell**
   (<https://support.google.com/googleplay/android-developer/answer/9306917>). If it isn't, see section 4.
3. **Payment methods** → **Add payment method** → **Bank account**:
   - **Account holder name**
   - **Bank name**, **SWIFT / BIC**
   - **IBAN** or account number, **currency USD**
   Google may send a small test deposit to confirm the account.
4. **Tax info** → **Manage tax info** → US tax questionnaire → **W-8BEN** or **W-8BEN-E**, like Apple.
5. **Identity verification**: Google may ask for an ID photo and proof of address.

Google pays around the 15th of each month for the previous month, once you pass the minimum.

---

## 3. Questions to ask your Lebanese bank

Take this list to your branch or relationship manager:

1. Can my account receive **incoming international USD wire transfers** (SWIFT) from **Apple
   (Apple Inc. / Apple Distribution International)** and **Google (Google Payment / Google Ireland)**?
2. Will those transfers be credited as **fresh dollars** (usable / withdrawable in cash USD), not
   "lollars"? Is that written in the account terms?
3. Do I need a **separate fresh-USD account** for this? What does it cost to open and keep it?
4. **Fees**: what is the fee for each incoming transfer (fixed amount or %), and are there
   correspondent / intermediary bank fees deducted before the money arrives?
5. **Time**: how many working days until the money is in my account?
6. What is your **SWIFT/BIC code**, and which **correspondent bank in the US** do you use for USD?
7. Will you need **documents** for each payment (invoice, contract, proof of activity), and will
   you ask about the source of funds? Is a letter from Apple/Google's reports enough?
8. Are there **limits** on how much I can receive or withdraw per month?
9. Can I withdraw the money in cash or **transfer it out** again (e.g. to pay for services abroad)?
10. Is there any problem receiving money as an **individual** versus a **registered business**?

---

## 4. If your bank can't receive the payments – options to look into

Options only, not recommendations. Each has costs, paperwork and tax effects: talk to an accountant.

- **Another Lebanese bank** that clearly offers fresh-USD accounts with incoming international transfers.
- **A bank account abroad in your name**, in a country where you can legally open one (for
  example where you have residence, family ties or a work permit).
- **A company registered abroad** (for example in the UAE, Cyprus, the UK or a US state) with its
  own bank account. The developer accounts are then opened in the company's name (an
  "Organization" account; Apple asks for a D-U-N-S number for companies).
- **Online business accounts / fintech services** that give you a USD account number abroad.
  Check that they accept residents of Lebanon and that Apple and Google accept their account details
  (some only accept traditional banks).
- **A trusted partner's company** that publishes the app and pays you under a written contract
  (simplest technically, but you depend on them: get a lawyer to write the contract).
- **Keep subscriptions off for now**: leave `SUBSCRIPTIONS_ENABLED=false`. Pros use Basic and the free trial;
  you can turn paid plans on later without a new design.

---

## 5. When payouts are ready

1. Create the subscriptions in both stores and set up RevenueCat (SETUP_KEYS.md → step 4).
2. In `.env` (and the EAS environment variables): `SUBSCRIPTIONS_ENABLED=true`.
3. Build a new version (`npx eas build`) and test a purchase with a **sandbox / test account**
   (Apple: **Users and Access** → **Sandbox**; Google: **License testing**).
