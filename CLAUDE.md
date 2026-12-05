# Working rules for SnapSpotter (follow always, in every session)

## 1. Save constantly
- After EVERY small piece of work (one screen, one feature, one fix, one file), immediately run:
  `git add -A && git commit -m "<short description>" && git push origin main`
- Never wait to finish a whole section before pushing. Small commits, pushed right away.
- If something is half-done, still commit and push it with "WIP:" at the start of the message, so nothing is lost if the session stops or hits its usage limit.
- If a push fails, retry and tell the owner. Never leave work only on the machine.

## 2. Keep a progress log
- Keep PROGRESS.md at the root of the repo. After every commit, update it with:
  - ✅ Done: what's finished (with section numbers from the plan)
  - 🔄 In progress: exactly what you were doing, which files, and the next step
  - ⏳ Not started: what's left
  - ⚠️ Problems / decisions the owner needs to make
- Commit and push PROGRESS.md together with the work.

## 3. Save the full plan
- The owner's full requirements are in PLAN.md. Never change what they asked for without asking first.
  If something should be different, write it under "Suggestions" in PROGRESS.md and keep following the plan.
- When the owner sends new requirements, add them to PLAN.md word for word.

## 4. When starting a new session
- First read CLAUDE.md, PLAN.md and PROGRESS.md, run `git pull`, then continue exactly from "In progress".
  Don't start over and don't redo finished work.

## 5. Never
- Never delete the owner's files or data, force-push or rewrite git history.
- Never put API keys or passwords in the code. Use env variables and .env (which is in .gitignore).
  `.env.example` lists the names only. Never put the Supabase service role key in an `EXPO_PUBLIC_` variable.

## Project notes
- Expo SDK 58 / React Native / expo-router / TypeScript. Install packages with `EXPO_OFFLINE=1`.
- Before every commit: `npm run typecheck` (and `npm test` when logic changes).
- Database tests: `supabase/tests/run.sh` against a local Postgres (see README).
- App texts are translated: add every new string to both `src/i18n/en.json` and `src/i18n/ar.json`.
- Bookings are NOT done in the app: the main action is "Book on WhatsApp"; the app only sends inquiries.
- Photos must be legally usable: no Pinterest, no random stock, no strangers' faces. See PLAN.md Part D.
