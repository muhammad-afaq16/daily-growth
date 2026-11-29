# My Daily Growth

A private nightly checklist and journal for building discipline, character
and consistency: Deen & Salah, haya, self-control, career, family, health and
honesty. Sign in with email and password (Supabase Auth); your data is stored
in your account in Supabase (PostgreSQL), so an internet connection is
required.

- **Daily checklist:** Yes / No / N/A for each question, grouped by category.
- **Reflection:** 11 optional prompts, saved automatically as you write.
- **Dashboard, History and Analytics:** progress and patterns calculated only
  from what you actually recorded.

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

Requires Node.js 22+ (supabase-js).

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npm run build      # static export in out/ (see Build steps)
npm run preview    # serve out/ locally
```

Copy `.env.example` to `.env` and fill in your Supabase project URL and
publishable (anon) key, then restart/rebuild: the values are inlined at build
time. Apply `supabase/migrations/*.sql` in the Supabase SQL editor, then run
`supabase/tests/rls_test.sql` to confirm Row Level Security (every user can
only read and change their own rows). On first sign-in the app creates the
account's settings and starter question bank.

There is no automated test suite; verify with typecheck, lint, build and manual
checks in the running app.

### Tech

- Next.js 16.4 App Router, **static export** (`output: "export"` in [next.config.ts](next.config.ts)), React 19, TypeScript strict, path alias `@/*` → `src/*`.
- Tailwind CSS 4 (tokens in [src/app/globals.css](src/app/globals.css)), Base UI primitives + shadcn-style components (`components.json`, style `base-nova`, lucide icons), `class-variance-authority`, `cn` from `@/lib/utils`.
- Data: **Supabase (PostgreSQL)** via `@supabase/supabase-js` for authentication and all application data, read through an in-memory TanStack Query cache. Nothing is stored in the browser except the theme preference and the sign-in session.
- Recharts (Analytics only), date-fns.

### Structure

```
src/
  app/            routes (thin), error/404 pages, manifest, icons
  features/       one folder per page; pure `model.ts` files hold the calculations
  components/     ui/ (design-system primitives), layout/ (shell, navigation)
  hooks/          shared React hooks (today's date, autosave, theme, …)
  lib/            pure logic: dates, scoring, errors, theme, autosave
    auth/         Supabase auth actions and session store
    supabase/     the single Supabase client + config validation
    db/           Supabase data repositories (the only code that touches the database)
supabase/         SQL migrations and the RLS test script
scripts/          build steps, icon generator, preview server
```

- `/design-system` is an internal page showing every design token and component.
  It isn't linked from the app.
- Design tokens (colours, type scale, spacing) live in `src/app/globals.css`.

### Build steps

`npm run build` runs:

1. `next build`, which produces a static export in `out/`.
2. `scripts/fix-export-segments.mjs`, a workaround for a Next.js 16.4 export
   quirk where link-prefetch files are written to a path the client doesn't
   request. Re-check this when upgrading Next.js.

App icons are generated from one SVG with `npm run icons`. The outputs are
committed.

## Deploying

`out/` is plain static files, so any static host works for free. Set the
Supabase env values before building, and add the site URL (plus
`/auth/callback` and `/auth/reset-password`) to Supabase Auth → URL
Configuration.

| Host | Notes |
|---|---|
| **Cloudflare Pages** / **Netlify** | Build command `npm run build`, output directory `out`. Security and cache headers apply automatically from `public/_headers`. |
| **Vercel** | Same build settings. Port the headers from `public/_headers` to `vercel.json` if you want them. |
| **GitHub Pages** | Works, but can't set custom headers. |

After deploying, open the site on your phone and choose **Install app** or
**Add to Home screen**. Long-press the icon for shortcuts to tonight's checklist
and reflection.
