import type { AnswerStatus, DailyResponse, DateKey } from "@/types";
import { isDateKey, type DateRange } from "@/lib/dates";
import { responseFromRow, type ResponseRow } from "./rows";
import { getLogicalToday } from "./settings";
import { fetchAll, supabase, unwrap, write } from "./supabase";

export { responseId } from "./rows";

const STATUSES: readonly AnswerStatus[] = ["yes", "no", "na"];

export async function getResponsesForDate(date: DateKey): Promise<DailyResponse[]> {
  return getResponsesInRange({ start: date, end: date });
}

/** Every answer in the range (inclusive), across as many pages as needed. */
export async function getResponsesInRange({ start, end }: DateRange): Promise<DailyResponse[]> {
  const rows = await fetchAll<ResponseRow>((from, to) =>
    supabase()
      .from("responses")
      .select("*")
      .gte("date", start)
      .lte("date", end)
      .order("date")
      .order("question_id")
      .range(from, to)
  );
  return rows.map(responseFromRow);
}

/**
 * Saves (or changes) one answer and records the day's expected question set,
 * atomically (the `record_answer` database function). Changing an existing
 * answer keeps its original snapshot so the meaning of a past record never
 * shifts.
 */
export async function recordAnswer(date: DateKey, questionId: string, status: AnswerStatus): Promise<void> {
  if (!isDateKey(date)) throw new RangeError(`Invalid date: "${date}"`);
  if (!STATUSES.includes(status)) throw new RangeError(`Invalid status: "${status}"`);
  await write(async () => {
    const today = await getLogicalToday();
    if (date > today) throw new RangeError("Cannot record answers for a future date.");
    unwrap(
      await supabase().rpc("record_answer", { p_today: today, p_date: date, p_question_id: questionId, p_status: status })
    );
  });
}

/**
 * Returns a question to "unanswered" for that day. The day's expected set is
 * left alone, so the question correctly counts as still to do.
 */
export async function clearAnswer(date: DateKey, questionId: string): Promise<void> {
  if (!isDateKey(date)) throw new RangeError(`Invalid date: "${date}"`);
  await write(async () => {
    unwrap(await supabase().from("responses").delete().eq("date", date).eq("question_id", questionId));
  });
}
