import { QueryClient } from "@tanstack/react-query";

/**
 * The in-memory cache of data read from Supabase (TanStack Query). It only
 * lives as long as the tab: Supabase is the single source of truth.
 *
 * - Every repository write ends with `refreshData()`, which re-reads the
 *   queries on screen, so all views stay in step.
 * - Data is also re-read when the tab regains focus, picking up changes made
 *   on another device.
 * - A failed first load is thrown to the route's error boundary; a failed
 *   background refresh keeps showing the data already loaded.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: true,
      // Run even when the browser thinks it's offline, so the user sees a
      // clear "can't reach the server" error instead of an endless skeleton.
      networkMode: "always",
      throwOnError: (_error, query) => query.state.data === undefined,
    },
    mutations: { networkMode: "always", retry: false },
  },
});

/** Query key of the one-off account setup (see AuthGate); never refreshed by writes. */
export const ACCOUNT_KEY = "account";

/** Re-reads all cached data (called by every write). Never rejects. */
export function refreshData(): Promise<void> {
  return queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== ACCOUNT_KEY });
}

/** Forgets all cached data (sign-out, or a different user signing in). */
export function clearData(): void {
  queryClient.clear();
}
