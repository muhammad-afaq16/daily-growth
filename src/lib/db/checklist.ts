import type { DailyResponse, DateKey } from "@/types";
import { selectQuestionsForDate, type ChecklistForDate } from "@/lib/checklist";
import { getDayRecord } from "./days";
import { getQuestionBank } from "./questions";
import { getResponsesForDate } from "./responses";
import { getLogicalToday } from "./settings";

export interface ChecklistData extends ChecklistForDate {
  date: DateKey;
  isToday: boolean;
  responses: DailyResponse[];
}

/** Everything the checklist screen needs for one date (read-only). */
export async function getChecklistForDate(date: DateKey): Promise<ChecklistData> {
  const [today, { categories, questions }, dayRecord, responses] = await Promise.all([
    getLogicalToday(),
    getQuestionBank(), // deleted questions are never shown, so the live bank is enough
    getDayRecord(date),
    getResponsesForDate(date),
  ]);
  const isToday = date === today;
  return {
    date,
    isToday,
    responses,
    ...selectQuestionsForDate({ isToday, categories, questions, dayRecord, responses }),
  };
}
