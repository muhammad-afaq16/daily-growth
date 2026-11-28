import type { DateKey, Reflection, ReflectionFields } from "@/types";
import { isDateKey, type DateRange } from "@/lib/dates";
import { pickReflectionFields } from "@/lib/reflection-fields";
import { db } from "./index";

export {
  REFLECTION_FIELDS,
  emptyReflectionFields,
  hasReflectionContent,
  pickReflectionFields,
} from "@/lib/reflection-fields";

/** Rows written before a field existed lack it; fill gaps so callers can trust the type. */
function normalize(row: Reflection): Reflection {
  return {
    date: row.date,
    ...pickReflectionFields(row),
    createdAt: row.createdAt ?? null,
    updatedAt: row.updatedAt ?? null,
  };
}

export async function getReflection(date: DateKey): Promise<Reflection | undefined> {
  const row = await db.reflections.get(date);
  return row && normalize(row);
}

export async function getReflectionsInRange({ start, end }: DateRange): Promise<Reflection[]> {
  return (await db.reflections.where("date").between(start, end, true, true).toArray()).map(normalize);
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
