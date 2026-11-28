# My Daily Growth

A private, local-first nightly checklist and journal for building discipline,
character and consistency: Deen & Salah, haya, self-control, career, family,
health and honesty.

- **Daily checklist:** Yes / No / N/A for each question, grouped by category.
- **Reflection:** 11 optional prompts, saved automatically as you write.
- **Dashboard, History and Analytics:** progress and patterns calculated only
  from what you actually recorded.
- **Installable and offline:** works as a home-screen app, even without a connection.

## Privacy and your data

There is no account, server or cloud sync. Everything is stored in your
browser's IndexedDB on this device.

- **Back up regularly:** Settings → Data & backup → *Export backup*. The JSON
  file is the only way to move your data to another device or recover it.
- **Protect from clearing:** browsers may delete site data when storage runs
  low. Use *Protect my data* in Settings (installing the app makes browsers more
  likely to grant this).
- Importing a backup or erasing data always downloads a safety copy first.

## How the numbers work

| Term | Definition |
|---|---|
| Day | Starts at **4:00 AM** (configurable), so a checklist finished after midnight counts for the previous night. |
| Completion | Answered ÷ expected questions. N/A counts as answered. |
| Score | Good answers ÷ (good + missed). N/A and unanswered **never** count as failures. |
| No data | Shown as "—", never as a misleading 0% or 100%. |

History keeps each answer's original wording, so editing or deleting a
question never rewrites past records.

## Development

Requires Node.js 20+.

```bash
npm install
npm run dev        # http://localhost:3000 (service worker disabled in dev)
npm test           # Vitest: scoring, dates, database, migrations, backups, models
npm run typecheck
npm run lint
npm run build      # static export → out/ (+ service worker)
npm run preview    # serve out/ locally to test the installable/offline app
```

> **Windows:** run tests from PowerShell or cmd. Git Bash reports the drive
> as lowercase `c:`, which makes Vitest load itself twice and fail.

### Tech

Next.js 16 (App Router, static export) · React 19 · TypeScript (strict) ·
Tailwind CSS 4 · Base UI primitives (shadcn-style components) · Dexie
(IndexedDB) · Recharts (Analytics only) · date-fns · Vitest + fake-indexeddb.

### Structure

```
src/
  app/            routes (thin), error/404 pages, manifest, icons
  features/       one folder per page; pure `model.ts` files hold the calculations
  components/     ui/ (design-system primitives), layout/ (shell, navigation)
  hooks/          shared React hooks (today's date, autosave, theme, …)
  lib/            pure logic: dates, scoring, errors, theme, autosave
  lib/db/         Dexie schema + migrations, and the only code that touches the database
scripts/          build steps (service worker, export fix), icon generator, preview server
```

- `/design-system` is an internal page showing every design token and component.
  It isn't linked from the app and is excluded from the offline cache.
- Design tokens (colours, type scale, spacing) live in `src/app/globals.css`.

### Build steps

`npm run build` runs:

1. `next build`, which produces a static export in `out/`.
2. `scripts/fix-export-segments.mjs`, a workaround for a Next.js 16.4 export
   quirk where link-prefetch files are written to a path the client doesn't
   request. Re-check this when upgrading Next.js.
3. `scripts/build-sw.mjs`, which writes `out/sw.js` with every exported file
   precached and a version derived from the file contents.

App icons are generated from one SVG with `npm run icons`. The outputs are
committed.

## Deploying

`out/` is plain static files, so any static host works for free. HTTPS is
required for installation and offline support (hosts provide it).

| Host | Notes |
|---|---|
| **Cloudflare Pages** / **Netlify** | Build command `npm run build`, output directory `out`. Security and cache headers apply automatically from `public/_headers`. |
| **Vercel** | Same build settings. Port the headers from `public/_headers` to `vercel.json` if you want them. |
| **GitHub Pages** | Works, but can't set custom headers. |

After deploying, open the site on your phone and choose **Install app** or
**Add to Home screen**. Long-press the icon for shortcuts to tonight's checklist
and reflection.
