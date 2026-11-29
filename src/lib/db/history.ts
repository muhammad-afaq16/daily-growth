import type { DateKey } from "@/types";
import { supabase, unwrap } from "./supabase";

async function firstDate(table: "responses" | "reflections"): Promise<DateKey | null> {
  const row = unwrap<{ date: DateKey }>(
    await supabase().from(table).select("date").order("date").limit(1).maybeSingle()
  );
  return row?.date ?? null;
}

/**
 * The earliest day with any answer or reflection, or null for a new user.
 * Used to tell "no record" apart from "before you started tracking".
 */
export async function getFirstRecordedDate(): Promise<DateKey | null> {
  const candidates = (await Promise.all([firstDate("responses"), firstDate("reflections")])).filter(
    (date): date is DateKey => date !== null
  );
  return candidates.length ? candidates.sort()[0] : null;
}
