import type { AppSettings, DateKey } from "@/types";
import { getLogicalDate } from "@/lib/dates";
import { db } from "./index";
import { createDefaultSettings } from "./seed";

/** Never writes, so it is safe inside `useLiveQuery`. */
export async function getSettings(): Promise<AppSettings> {
  return (await db.settings.get("app")) ?? createDefaultSettings(0, null);
}

/** The current logical day according to the stored day-start hour. */
export async function getLogicalToday(now: Date = new Date()): Promise<DateKey> {
  const { dayStartHour } = await getSettings();
  return getLogicalDate(now, dayStartHour);
}

export type EditableSettings = Pick<AppSettings, "dayStartHour" | "weekStartsOn">;

export async function updateSettings(patch: Partial<EditableSettings>): Promise<void> {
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
