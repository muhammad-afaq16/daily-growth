# My Daily Growth — project guide

Private nightly checklist + reflection app (Deen, haya, self-control, career, family, health, honesty). See [README.md](README.md) for product behaviour and scoring definitions. Also read [AGENTS.md](AGENTS.md): this is Next.js 16 with breaking changes, so check `node_modules/next/dist/docs/` before writing Next-specific code.

## Stack (verified in package.json / config)

- Next.js 16.4 App Router, **static export** (`output: "export"` in [next.config.ts](next.config.ts)), React 19, TypeScript strict, path alias `@/*` → `src/*`.
- Tailwind CSS 4 (tokens in [src/app/globals.css](src/app/globals.css)), Base UI primitives + shadcn-style components (`components.json`, style `base-nova`, lucide icons), `class-variance-authority`, `cn` from `@/lib/utils`.
- Data: **Supabase (PostgreSQL)** via `@supabase/supabase-js` is the single source of truth for auth and all application data. Online-only: no IndexedDB, localStorage or other browser storage for app data (localStorage holds only the theme and Supabase's session). No service worker / offline mode.
- `@tanstack/react-query`: in-memory cache of Supabase reads (`lib/data-cache.ts`, `hooks/use-data.ts`).
- Recharts (Analytics only), date-fns.

## Verification

**No automated tests.** Vitest and test files were removed on purpose; do not add any test framework or `*.test.ts` files. Verify with `npm run typecheck`, `npm run lint`, `npm run build`, and manual checks in the running app.

## Architecture

```
src/app/(app)/      signed-in pages; layout wraps DataProvider + AuthGate (sets up the account) + AppShell
src/app/(auth)/     /login, /auth/callback, /auth/reset-password
src/features/<x>/   one folder per page: index.tsx (client feature), plus model.ts (pure calcs)
src/components/ui/  design-system primitives; layout/ = shell, nav, auth gate
src/hooks/          shared hooks (useData, auth, autosave, save queue, logical today, theme…)
src/lib/            pure logic (dates, scoring, checklist, autosave, errors, theme) + data-cache.ts
src/lib/db/         Supabase repositories (one file per table), rows.ts mappers, supabase.ts helpers, account bootstrap, seed bank — the ONLY code that touches the DB
src/lib/auth/       Supabase auth actions, session store (external store), redirect + error helpers
src/lib/supabase/   lazy `getSupabase()` client + config validation
src/types/index.ts  shared domain types
supabase/           migrations/0001_init.sql (tables, RLS, RPCs), tests/rls_test.sql (SQL pasted into the Supabase editor by the user)
public/sw.js        self-unregistering stub that retires the old offline service worker
scripts/            build steps, icon generator, preview server
```

### Where new things go

- **Page:** thin `src/app/(app)/<route>/page.tsx` (exports `metadata`, renders `<Page>`/`<PageHeader>`, wraps the feature in `<Suspense>` when it reads search params) + `src/features/<route>/index.tsx` (`"use client"`). Add to [navigation.ts](src/components/layout/navigation.ts) if it needs a nav entry.
- **Calculations:** pure functions in the feature's `model.ts`. Shared pure logic goes in `src/lib/`.
- **Data access:** add repository functions in `src/lib/db/<table>.ts` using `supabase()`, `unwrap`/`unwrapList`, and `fetchAll` for anything that can exceed 1,000 rows. Wrap every write in `write()` (refreshes the cache). Multi-step or snapshot-affecting writes belong in SQL functions (new numbered migration). Components never call Supabase directly.
- **Hook:** `src/hooks/use-*.ts`. **UI primitive:** `src/components/ui/`. **Shared non-primitive component:** `src/components/`.
- **Auth/Supabase code:** `src/lib/auth/` and `src/lib/supabase/` only. Use `getSupabase()`; never create another client.

## Conventions

- Features read data with `useData(key, loader, options)`: the key lists every input; returns `undefined` while loading; a failed first load goes to the route error boundary (use `throwOnError: false` outside page boundaries). Saves go through the autosave/save-queue hooks and `lib/autosave.ts`; mutating repos refresh all queries. Errors → `describeError`/`errorMessage` (`lib/errors.ts`).
- Dates are `DateKey` strings (`yyyy-MM-dd`) via `@/lib/dates`. The "day" rolls over at 4:00 AM (configurable) — use `useLogicalToday` / `getLogicalToday`, not `new Date()`, for "today".
- Styling uses semantic tokens (`bg-card`, `text-muted-foreground`, `type-caption`…) and `cn()`. Change tokens in `globals.css`, not per component. Theme is `data-theme` on `<html>`, set by an inline script (see `lib/theme.ts`). Components in `ui/` are showcased on `/design-system` (internal, unlinked) — keep it in sync when adding a primitive.
- Components use the `@/` alias, named exports for components/hooks, default export for a feature's `index.tsx`.
- Show "—" for missing data, never a fake 0%/100%. N/A and unanswered are never failures.

## Do NOT change without being asked

- `output: "export"` / no server code: no API routes, server actions, middleware/proxy, or `@supabase/ssr`. Supabase is client-only; RLS is the security boundary. Never use or document the service-role/secret key (the app refuses to start with one).
- `NEXT_PUBLIC_SUPABASE_*` must be referenced literally in code (build-time inlining); env lives in `.env` (see [.env.example](.env.example)), rebuild after changes.
- History snapshots: answers keep their original question wording and expected-question set (`day_records`, maintained by the SQL functions); editing/deleting questions must never rewrite past records. Questions are never hard-deleted.
- Build pipeline: `scripts/fix-export-segments.mjs` (Next 16.4 export workaround — recheck on Next upgrades); `public/_headers` (CSP `connect-src` must allow Supabase).
- `supabase/migrations/*.sql` are applied manually by the user; add a new numbered file rather than editing `0001_init.sql`.
- Don't add dependencies without explaining why.

## Project status / workflow

- Dexie/IndexedDB → Supabase migration is complete; Dexie, backup/restore and the service worker are gone. Old browser data was intentionally not imported.
- The applied schema still has `restore_backup()`, `data_summary()` and `user_settings.last_exported_at`; the app no longer uses them (user chose not to drop them).
- Work one phase at a time, stop for approval, don't commit unless asked. When a change makes code obsolete, delete it in that same change.
