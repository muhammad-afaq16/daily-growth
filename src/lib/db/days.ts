import type { DateKey, DayRecord } from "@/types";
import type { DateRange } from "@/lib/dates";
import { dayRecordFromRow, type DayRecordRow } from "./rows";
import { fetchAll, supabase, unwrap } from "./supabase";

/**
 * Read-only: day records (each day's expected question set) are written by
 * the database functions — `record_answer` when an answer is saved, and the
 * question/category functions keep today's set in sync. Past days are never
 * rewritten.
 */

export async function getDayRecord(date: DateKey): Promise<DayRecord | undefined> {
  const row = unwrap<DayRecordRow>(await supabase().from("day_records").select("*").eq("date", date).maybeSingle());
  return row ? dayRecordFromRow(row) : undefined;
}

export async function getDayRecordsInRange({ start, end }: DateRange): Promise<DayRecord[]> {
  const rows = await fetchAll<DayRecordRow>((from, to) =>
    supabase().from("day_records").select("*").gte("date", start).lte("date", end).order("date").range(from, to)
  );
  return rows.map(dayRecordFromRow);
}
