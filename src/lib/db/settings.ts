import type { AppSettings, DateKey } from "@/types";
import { getLogicalDate, isWeekday } from "@/lib/dates";
import { queryClient } from "@/lib/data-cache";
import { settingsFromRow, type SettingsRow } from "./rows";
import { createDefaultSettings } from "./seed";
import { supabase, unwrap, write } from "./supabase";

/** Cache key of the settings row (shared by `useLogicalToday`, Preferences and writes). */
export const SETTINGS_KEY = ["settings"] as const;

/** Reads the settings row from Supabase. Use `getSettings()` unless you need a fresh read. */
export async function loadSettings(): Promise<AppSettings> {
  const row = unwrap<SettingsRow>(await supabase().from("user_settings").select("*").maybeSingle());
  // AuthGate creates the row on first sign-in; defaults only cover a row deleted meanwhile.
  return row ? settingsFromRow(row) : createDefaultSettings(0, null);
}

/** The settings, from the cache when fresh (most writes need "today", so this avoids a request each time). */
export function getSettings(): Promise<AppSettings> {
  return queryClient.fetchQuery({ queryKey: SETTINGS_KEY, queryFn: loadSettings });
}

/** The current logical day according to the stored day-start hour. */
export async function getLogicalToday(now: Date = new Date()): Promise<DateKey> {
  const { dayStartHour } = await getSettings();
  return getLogicalDate(now, dayStartHour);
}

export type EditableSettings = Pick<AppSettings, "dayStartHour" | "weekStartsOn">;

export async function updateSettings(patch: Partial<EditableSettings>): Promise<void> {
  if (patch.weekStartsOn !== undefined && !isWeekday(patch.weekStartsOn)) {
    throw new RangeError("Week start must be a day from 0 (Sunday) to 6 (Saturday).");
  }
  if (
    patch.dayStartHour !== undefined &&
    !(Number.isInteger(patch.dayStartHour) && patch.dayStartHour >= 0 && patch.dayStartHour <= 23)
  ) {
    throw new RangeError("Day start hour must be a whole number from 0 to 23.");
  }
  const row: Partial<SettingsRow> = {};
  if (patch.dayStartHour !== undefined) row.day_start_hour = patch.dayStartHour;
  if (patch.weekStartsOn !== undefined) row.week_starts_on = patch.weekStartsOn;
  // Upsert (keyed by user_id, which defaults to auth.uid()) so it also works if the row is missing.
  await write(async () => {
    unwrap(await supabase().from("user_settings").upsert(row, { onConflict: "user_id" }));
  });
}
