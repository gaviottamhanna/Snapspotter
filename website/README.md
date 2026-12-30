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

## The 3D home page

- `overrides/app/index.tsx` is the page, `lib/home/scene.ts` the 3D picture (Three.js), `lib/home/motion.ts` the movement (GSAP), `public/iris.js` the shutter.
- The mountains are Lebanon's real relief. `scripts/relief` made the two small pictures in `public/home` from the public
  [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM, GMTED2010, ETOPO1; credited in the page footer).
- Photos and places come from the app's own data. The first five featured places are the stops.
- The 3D code loads only on this page, stops when it is off screen, and lowers its resolution on slow phones.
  Without 3D, or with "reduce motion" on, the same places show as a simple list.

Plans are bought only in the phone app; the website shows a note about it.

## Cloudflare settings

Workers & Pages → Create application → From Git repository → Snapspotter:

| Setting | Value |
|---|---|
| Project name | `snapspotter` (same as in `wrangler.jsonc`) |
| Root directory / Path | `website` |
| Build command | `npm ci --prefix .. && npm ci && npm run build` |
| Deploy command | `npx wrangler deploy` |
| Build variables | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` (the public key only) |

Every push to `main` publishes the website again.
