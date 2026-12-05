# Backups and restoring (for the owner)

Two things need backing up:
1. **The database**: accounts, pages, places, messages, reviews, subscriptions.
2. **The photos** in Supabase Storage. **Database backups do not include photos.**

Check Supabase's current plans at <https://supabase.com/pricing>: plans and prices change.

## 1. Automatic daily backups (Supabase)

- On the **Free plan** there are no backups you can restore yourself. Free projects are also
  **paused after a week without activity**. Don't launch on the Free plan.
- On the **Pro plan** (about $25/month), Supabase makes a **daily backup** and keeps the last 7 days.
  This is the plan to use for the launch.
- For more safety (restore to any minute, e.g. "just before the mistake at 14:32"), turn on the
  **Point-in-Time Recovery** add-on (paid extra). Worth it once the app has many users.

### Turn it on
1. Supabase → **Organization settings** → **Billing** → upgrade to **Pro**.
2. Supabase → your project → **Database** → **Backups**: you'll see the daily backups listed.
   Nothing else to switch on.
3. Optional: same page → **Point in Time** → **Enable**.

### Restore a daily backup
Restoring **replaces the whole database** with the backup: everything written after that backup is lost.
1. If possible, first make a fresh copy of the current database (section 2), in case you need something from it.
2. Supabase → **Database** → **Backups** → choose the day → **Restore** → confirm.
3. The project is unavailable for a few minutes (longer for big databases). The app shows "offline"
   and keeps users' changes waiting, then sends them when the server is back.
4. Open the app and check: a few pages, your admin screen, a recent message.

## 2. Your own copy of the database (recommended weekly)

A copy on your own computer protects you even if something happens to the Supabase account.

1. Once: install PostgreSQL's tools (Mac: `brew install libpq` and follow its note; Windows: the
   PostgreSQL installer, "Command Line Tools" only).
2. Once: put `SUPABASE_DB_URL` in `.env` (Supabase → **Project Settings** → **Database** →
   **Connection string** → **URI**; use the **Session pooler** one if it doesn't connect, and replace
   `[YOUR-PASSWORD]` with your database password).
3. Every week: `npm run backup:db` → creates `backups/db-YYYY-MM-DD.dump`.
4. Copy that file to an external disk or a private cloud folder. It contains personal data (emails,
   phone numbers, messages): **never** share it or put it in GitHub (the `backups/` folder is already
   ignored by git).

### Restore your own copy
Ask a developer to help the first time. To restore into a **new, empty** Supabase project:
1. Create the new project and apply the migrations (README → Supabase).
2. `pg_restore --data-only --no-owner --disable-triggers --dbname "<new SUPABASE_DB_URL>" backups/db-YYYY-MM-DD.dump`
3. Put the new project's URL and keys in `.env` and EAS, and rebuild the app (or keep the old URL by
   restoring into the same project after making sure it's empty).

## 3. Photos (recommended weekly)

- `npm run backup:photos` → copies all portfolio, place and imported place photos to `backups/photos-YYYY-MM-DD/`.
- `npm run backup:photos -- /Volumes/MyDisk/snapspotter-photos` → copies to an external disk; run it
  again with the **same folder** later and it only downloads the new photos.
- ID documents are **not** copied: they are private and deleted after verification.

To put photos back: Supabase → **Storage** → the bucket (`portfolio`, `places` or `place-photos`) → **Upload**
the folders from your backup, keeping the same folder names (the database points to those paths).

## 4. Calendar

| When | What |
|---|---|
| Daily | Automatic (Supabase Pro) |
| Weekly | `npm run backup:db` and `npm run backup:photos`, copy both to an external disk |
| Every 3 months | Try a restore into a test project, to be sure the backups work |
| Before big changes (new migration, bulk import) | `npm run backup:db` first |
