import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { refreshData } from "@/lib/data-cache";
import { DatabaseError } from "@/lib/errors";

/** The app's one Supabase client (see `@/lib/supabase/client`). Repositories only. */
export function supabase(): SupabaseClient {
  return getSupabase();
}

/** What every supabase-js query/rpc resolves to (success or failure). */
interface QueryResult<T> {
  data: T | null;
  error: { message: string; code?: string | null } | null;
  status: number;
}

/**
 * Returns the data of a Supabase response, or throws a `DatabaseError`
 * (supabase-js returns errors instead of throwing them).
 * For `.maybeSingle()` the data can legitimately be null.
 */
export function unwrap<T>(result: QueryResult<T>): T | null {
  if (result.error) {
    throw new DatabaseError({ message: result.error.message, code: result.error.code, status: result.status });
  }
  return result.data;
}

/** Like `unwrap`, for queries that always return a list. */
export function unwrapList<T>(result: QueryResult<T[]>): T[] {
  return unwrap(result) ?? [];
}

/**
 * Runs a write, then re-reads the data on screen before resolving — so when
 * a save reports success, every view already shows its result. Refreshes
 * after failures too (the screen then shows what was really stored).
 */
export async function write<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } finally {
    await refreshData();
  }
}

/** PostgREST returns at most this many rows per request (Supabase's default "Max rows"). */
export const PAGE_SIZE = 1000;

/**
 * Reads every row of a query that may exceed one page. `page(from, to)` must
 * build the same query with a stable `.order(...)` and `.range(from, to)`.
 */
export async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<QueryResult<T[]>>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const batch = unwrapList(await page(from, from + PAGE_SIZE - 1));
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
}
