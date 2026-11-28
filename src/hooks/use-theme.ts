"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import {
  applyTheme,
  readThemePreference,
  resolveTheme,
  setThemePreference,
  subscribeToTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

/**
 * Current theme preference and the theme actually shown.
 * Both are `null` during server render / before hydration, so render a
 * neutral placeholder for anything theme-dependent until they're set.
 */
export function useTheme(): {
  preference: ThemePreference | null;
  resolved: ResolvedTheme | null;
  setPreference: (preference: ThemePreference) => void;
} {
  const preference = useSyncExternalStore(subscribeToTheme, readThemePreference, () => null);
  const resolved = useSyncExternalStore(
    subscribeToTheme,
    () => resolveTheme(readThemePreference()),
    () => null
  );
  return { preference, resolved, setPreference: setThemePreference };
}

/**
 * Mount once (root layout). Keeps <html data-theme> correct after React's
 * dev-mode remount resets it, and follows OS changes while on "system".
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme(readThemePreference());
    return subscribeToTheme(() => {});
  }, []);
  return null;
}
