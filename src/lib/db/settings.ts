import type { AppSettings, DateKey } from "@/types";
import { getLogicalDate } from "@/lib/dates";
import { db } from "./index";
import { createDefaultSettings } from "./seed";

/**
 * Never writes, so it is safe inside `useLiveQuery`. Fields added after a row
 * was stored fall back to their defaults.
 */
export async function getSettings(): Promise<AppSettings> {
  return { ...createDefaultSettings(0, null), ...(await db.settings.get("app")) };
}

/** The current logical day according to the stored day-start hour. */
export async function getLogicalToday(now: Date = new Date()): Promise<DateKey> {
  const { dayStartHour } = await getSettings();
  return getLogicalDate(now, dayStartHour);
}

/** Records that a backup was just exported. */
export async function markExported(at: number = Date.now()): Promise<void> {
  await db.transaction("rw", db.settings, async () => {
    const current = await getSettings();
    await db.settings.put({ ...current, lastExportedAt: at, updatedAt: at });
  });
}

export type EditableSettings = Pick<AppSettings, "dayStartHour" | "weekStartsOn">;

export async function updateSettings(patch: Partial<EditableSettings>): Promise<void> {
  if (patch.weekStartsOn !== undefined && ![0, 1, 2, 3, 4, 5, 6].includes(patch.weekStartsOn)) {
    throw new RangeError("Week start must be a day from 0 (Sunday) to 6 (Saturday).");
  }
  if (
    patch.dayStartHour !== undefined &&
    !(Number.isInteger(patch.dayStartHour) && patch.dayStartHour >= 0 && patch.dayStartHour <= 23)
  ) {
    throw new RangeError("Day start hour must be a whole number from 0 to 23.");
  }
  await db.transaction("rw", db.settings, async () => {
    const now = Date.now();
    const current = await getSettings();
    await db.settings.put({
      ...current,
      ...patch,
      createdAt: current.createdAt || now,
      updatedAt: now,
    });
  });
}
