import type { AnswerStatus, DailyResponse, DateKey } from "@/types";
import { isDateKey, type DateRange } from "@/lib/dates";
import { db } from "./index";
import { daySnapshotTables, touchDayRecord } from "./days";
import { getLogicalToday } from "./settings";

const STATUSES: readonly AnswerStatus[] = ["yes", "no", "na"];

/** Deterministic id = one answer per question per day, by construction. */
export function responseId(date: DateKey, questionId: string): string {
  return `${date}_${questionId}`;
}

export function getResponsesForDate(date: DateKey): Promise<DailyResponse[]> {
  return db.responses.where("date").equals(date).toArray();
}

export function getResponsesInRange({ start, end }: DateRange): Promise<DailyResponse[]> {
  return db.responses.where("date").between(start, end, true, true).toArray();
}

/**
 * Saves (or changes) one answer and records the day's expected question set,
 * atomically. Changing an existing answer keeps its original snapshot so the
 * meaning of a past record never shifts.
 */
export async function recordAnswer(
  date: DateKey,
  questionId: string,
  status: AnswerStatus
): Promise<void> {
  if (!isDateKey(date)) throw new RangeError(`Invalid date: "${date}"`);
  if (!STATUSES.includes(status)) throw new RangeError(`Invalid status: "${status}"`);

  await db.transaction("rw", [db.responses, ...daySnapshotTables()], async () => {
    if (date > (await getLogicalToday())) {
      throw new RangeError("Cannot record answers for a future date.");
    }
    const question = await db.questions.get(questionId);
    if (!question || question.deletedAt !== null) {
      throw new Error("This question no longer exists.");
    }

    const id = responseId(date, questionId);
    const now = Date.now();
    const existing = await db.responses.get(id);
    if (existing) {
      await db.responses.update(id, { status, answeredAt: now });
    } else {
      const category = await db.categories.get(question.categoryId);
      await db.responses.add({
        id,
        date,
        questionId,
        questionText: question.text,
        categoryId: question.categoryId,
        categoryName: category?.name ?? "",
        goodAnswer: question.goodAnswer,
        status,
        answeredAt: now,
      });
    }
    await touchDayRecord(date, questionId, now);
  });
}

/**
 * Returns a question to "unanswered" for that day. The day's expected set is
 * left alone, so the question correctly counts as still to do.
 */
export async function clearAnswer(date: DateKey, questionId: string): Promise<void> {
  if (!isDateKey(date)) throw new RangeError(`Invalid date: "${date}"`);
  await db.responses.delete(responseId(date, questionId));
}
