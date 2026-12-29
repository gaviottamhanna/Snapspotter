# SnapSpotter website

The full web version of SnapSpotter: same accounts, places, messages and pages as the phone app.

**The phone app is never changed from here** (owner, 30 Dec 2026). This folder only *reads* the app's code
(`../app`, `../src`, `../assets`). Everything the website does differently lives in this folder:

| Folder | What it is |
|---|---|
| `overrides/` | The website's version of an app file, same path (`overrides/src/components/ui.tsx`) |
| `lib/` | Website-only code: top menu, dialogs, map in the browser, texts (`strings.ts`, EN + AR) |
| `app/`, `generated/` | Made from the app's screens by `scripts/routes.mjs` before each build. Do not edit |

```bash
npm ci                 # in the project folder, once
cd website && npm ci   # once
npm run build:demo     # sample data, to look at the design
npm run build          # the real site → website/dist (needs the two EXPO_PUBLIC_SUPABASE_ keys)
npm run typecheck
npm run check-app      # fails if anything outside website/ changed since the website was started
```

Plans are bought only in the phone app; the website shows a note about it.
