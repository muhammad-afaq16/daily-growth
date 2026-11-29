"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

export interface UseDataOptions {
  /** false = wait (e.g. until "today" is known). */
  enabled?: boolean;
  /** Keep showing the previous result while a new key loads (period/month switches). */
  keepPrevious?: boolean;
  /**
   * false = never throw to an error boundary; the value just stays undefined.
   * Use for UI outside a page's error boundary (navigation, layout).
   */
  throwOnError?: boolean;
}

/**
 * Reads data from Supabase through the shared cache. Returns `undefined`
 * while loading; a failed first load is thrown to
 * the nearest error boundary. Refreshes automatically after every write.
 *
 * `key` identifies the data: include every value `load` depends on
 * (e.g. `["checklist", date]`). `load` must not resolve to `undefined`.
 */
export function useData<T>(
  key: readonly unknown[],
  load: () => Promise<T>,
  { enabled = true, keepPrevious = false, throwOnError }: UseDataOptions = {}
): T | undefined {
  return useQuery({
    queryKey: key,
    queryFn: load,
    enabled,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
    ...(throwOnError === false && { throwOnError: false }),
  }).data;
}
