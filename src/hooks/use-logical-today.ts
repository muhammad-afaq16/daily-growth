"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { DateKey } from "@/types";
import { getLogicalDate, getNextDayStart } from "@/lib/dates";
import { SETTINGS_KEY, loadSettings } from "@/lib/db/settings";
import { useData } from "./use-data";

/**
 * The current logical day (respects the "day starts at" hour), or `null`
 * while settings load and during server prerender (AuthGate preloads them,
 * so inside the app it is known immediately). Re-renders when the day
 * rolls over or when the tab becomes visible again (e.g. after sleep).
 */
export function useLogicalToday(): DateKey | null {
  // Used by the layout (outside page error boundaries): never throws.
  const settings = useData(SETTINGS_KEY, loadSettings, { throwOnError: false });
  const dayStartHour = settings?.dayStartHour ?? null;

  const subscribe = useCallback(
    (onChange: () => void) => {
      if (dayStartHour === null) return () => {};
      let timer: ReturnType<typeof setTimeout>;
      const schedule = () => {
        const now = new Date();
        const delay = getNextDayStart(now, dayStartHour).getTime() - now.getTime();
        timer = setTimeout(() => {
          onChange();
          schedule();
        }, delay + 1000);
      };
      const onVisibility = () => {
        if (document.visibilityState === "visible") onChange();
      };
      schedule();
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    },
    [dayStartHour]
  );

  return useSyncExternalStore(
    subscribe,
    () => (dayStartHour === null ? null : getLogicalDate(new Date(), dayStartHour)),
    () => null
  );
}
