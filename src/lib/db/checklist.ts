import type { DailyResponse, DateKey } from "@/types";
import { selectQuestionsForDate, type ChecklistForDate } from "@/lib/checklist";
import { db } from "./index";
import { getLogicalToday } from "./settings";

export interface ChecklistData extends ChecklistForDate {
  date: DateKey;
  isToday: boolean;
  responses: DailyResponse[];
}

/** Everything the checklist screen needs for one date (read-only; safe in liveQuery). */
export async function getChecklistForDate(date: DateKey): Promise<ChecklistData> {
  const [today, categories, questions, dayRecord, responses] = await Promise.all([
    getLogicalToday(),
    db.categories.orderBy("order").toArray(),
    db.questions.toArray(),
    db.days.get(date),
    db.responses.where("date").equals(date).toArray(),
  ]);
  const isToday = date === today;
  return {
    date,
    isToday,
    responses,
    ...selectQuestionsForDate({ isToday, categories, questions, dayRecord, responses }),
  };
}
