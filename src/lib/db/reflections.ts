import type { DateKey, Reflection, ReflectionFields } from "@/types";
import { isDateKey, type DateRange } from "@/lib/dates";
import { pickReflectionFields } from "@/lib/reflection-fields";
import { reflectionFieldsToRow, reflectionFromRow, type ReflectionRow } from "./rows";
import { fetchAll, supabase, unwrap, write } from "./supabase";

export {
  REFLECTION_FIELDS,
  emptyReflectionFields,
  hasReflectionContent,
  pickReflectionFields,
} from "@/lib/reflection-fields";

export async function getReflection(date: DateKey): Promise<Reflection | undefined> {
  const row = unwrap<ReflectionRow>(await supabase().from("reflections").select("*").eq("date", date).maybeSingle());
  return row ? reflectionFromRow(row) : undefined;
}

export async function getReflectionsInRange({ start, end }: DateRange): Promise<Reflection[]> {
  const rows = await fetchAll<ReflectionRow>((from, to) =>
    supabase().from("reflections").select("*").gte("date", start).lte("date", end).order("date").range(from, to)
  );
  return rows.map(reflectionFromRow);
}

/**
 * Upsert keyed by (user, date), so two tabs or devices can never create
 * duplicates. `created_at` is kept on update; `updated_at` is set by the database.
 */
export async function saveReflection(date: DateKey, fields: ReflectionFields): Promise<void> {
  if (!isDateKey(date)) throw new RangeError(`Invalid date: "${date}"`);
  await write(async () => {
    unwrap(
      await supabase()
        .from("reflections")
        .upsert({ date, ...reflectionFieldsToRow(pickReflectionFields(fields)) }, { onConflict: "user_id,date" })
    );
  });
}
