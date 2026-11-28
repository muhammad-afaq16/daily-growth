import type { DateKey, Reflection, ReflectionField, ReflectionFields } from "@/types";
import { isDateKey } from "@/lib/dates";
import { db } from "./index";

export const REFLECTION_FIELDS: readonly ReflectionField[] = [
  "achievement",
  "failure",
  "triggers",
  "lessons",
  "gratitude",
  "tomorrowGoal",
];

export function emptyReflectionFields(): ReflectionFields {
  return {
    achievement: "",
    failure: "",
    triggers: "",
    lessons: "",
    gratitude: "",
    tomorrowGoal: "",
  };
}

export function pickReflectionFields(source: Partial<ReflectionFields>): ReflectionFields {
  const fields = emptyReflectionFields();
  for (const key of REFLECTION_FIELDS) fields[key] = source[key] ?? "";
  return fields;
}

/** A reflection with only whitespace counts as not written. */
export function hasReflectionContent(fields: Partial<ReflectionFields> | undefined): boolean {
  return !!fields && REFLECTION_FIELDS.some((key) => (fields[key] ?? "").trim() !== "");
}

export function getReflection(date: DateKey): Promise<Reflection | undefined> {
  return db.reflections.get(date);
}

/** Upsert keyed by date, so concurrent tabs can never create duplicates. */
export async function saveReflection(date: DateKey, fields: ReflectionFields): Promise<void> {
  if (!isDateKey(date)) throw new RangeError(`Invalid date: "${date}"`);
  await db.transaction("rw", db.reflections, async () => {
    const now = Date.now();
    const existing = await db.reflections.get(date);
    await db.reflections.put({
      date,
      ...pickReflectionFields(fields),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    });
  });
}
