import type { DateKey, DayRecord, Timestamp } from "@/types";
import type { DateRange } from "@/lib/dates";
import { selectActiveQuestions } from "@/lib/checklist";
import { db } from "./index";
import { getLogicalToday } from "./settings";

/** Tables any day-snapshot update touches; include them in the caller's transaction. */
export function daySnapshotTables() {
  return [db.categories, db.questions, db.days, db.settings];
}

async function loadActiveQuestionIds(): Promise<string[]> {
  const [categories, questions] = await Promise.all([
    db.categories.toArray(),
    db.questions.toArray(),
  ]);
  return selectActiveQuestions(categories, questions).map((q) => q.id);
}

export function getDayRecord(date: DateKey): Promise<DayRecord | undefined> {
  return db.days.get(date);
}

export function getDayRecordsInRange({ start, end }: DateRange): Promise<DayRecord[]> {
  return db.days.where("date").between(start, end, true, true).toArray();
}

/**
 * Called whenever an answer is saved for `date`.
 * - Today, or a day with no record yet: expected = currently active questions.
 * - A past day that already has a record: keep its set, just add this question.
 */
export async function touchDayRecord(
  date: DateKey,
  questionId: string,
  now: Timestamp
): Promise<void> {
  const [record, today] = await Promise.all([db.days.get(date), getLogicalToday()]);
  if (!record || date === today) {
    const ids = new Set(await loadActiveQuestionIds());
    ids.add(questionId);
    await db.days.put({
      date,
      questionIds: [...ids],
      createdAt: record?.createdAt ?? now,
      updatedAt: now,
    });
  } else if (!record.questionIds.includes(questionId)) {
    await db.days.update(date, {
      questionIds: [...record.questionIds, questionId],
      updatedAt: now,
    });
  }
}

/**
 * Keeps today's expected set in sync after questions or categories are
 * (de)activated. Past days are never rewritten.
 */
export async function syncTodaySnapshot(): Promise<void> {
  const today = await getLogicalToday();
  const record = await db.days.get(today);
  if (!record) return;
  await db.days.update(today, {
    questionIds: await loadActiveQuestionIds(),
    updatedAt: Date.now(),
  });
}
