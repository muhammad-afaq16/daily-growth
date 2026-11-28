/**
 * History calculations: the month calendar and a single day's detail.
 * Pure functions over stored records — never invents data.
 */
import { getDay, type Day } from "date-fns";
import type {
  AnswerStatus,
  Category,
  DailyResponse,
  DateKey,
  DayRecord,
  GoodAnswer,
  Question,
  Reflection,
} from "@/types";
import { eachDateKey, parseDateKey, type DateRange } from "@/lib/dates";
import { averageOf, isGoodAnswer, summarizeDay, type DaySummary } from "@/lib/scoring";
import { hasReflectionContent } from "@/lib/reflection-fields";

/**
 * - complete: every expected question answered
 * - partial: some answers
 * - none: nothing answered on a day you were already tracking
 * - before-start: before your first record (nothing was expected yet)
 * - future: hasn't happened
 */
export type HistoryDayStatus = "complete" | "partial" | "none" | "before-start" | "future";

export interface CalendarDay {
  date: DateKey;
  isToday: boolean;
  status: HistoryDayStatus;
  answered: number;
  expected: number | null;
  /** 0..1; null when the expected set is unknown or empty. */
  completion: number | null;
  score: number | null;
  hasReflection: boolean;
}

export interface MonthModel {
  range: DateRange;
  /** Rows of 7; null cells pad the first and last week. */
  weeks: (CalendarDay | null)[][];
  summary: {
    /** Days from your first record (or the 1st) up to today. */
    trackedDays: number;
    recordedDays: number;
    completeDays: number;
    reflections: number;
    /** Mean of daily scores. */
    averageScore: number | null;
  };
}

function groupByDate<T extends { date: DateKey }>(rows: readonly T[]): Map<DateKey, T[]> {
  const map = new Map<DateKey, T[]>();
  for (const row of rows) map.set(row.date, [...(map.get(row.date) ?? []), row]);
  return map;
}

/** Expected set: today uses the live active set; past days their snapshot. */
function expectedFor(
  date: DateKey,
  today: DateKey,
  activeIds: readonly string[],
  record: DayRecord | undefined
): readonly string[] | null {
  return date === today ? activeIds : (record?.questionIds ?? null);
}

export function buildMonth(input: {
  range: DateRange;
  today: DateKey;
  weekStartsOn: Day;
  firstRecordedDate: DateKey | null;
  activeQuestionIds: readonly string[];
  responses: readonly DailyResponse[];
  dayRecords: readonly DayRecord[];
  reflections: readonly Reflection[];
}): MonthModel {
  const { range, today, weekStartsOn, firstRecordedDate, activeQuestionIds } = input;
  const responsesByDate = groupByDate(input.responses);
  const recordByDate = new Map(input.dayRecords.map((d) => [d.date, d]));
  const reflectionDates = new Set(
    input.reflections.filter((r) => hasReflectionContent(r)).map((r) => r.date)
  );

  const days: CalendarDay[] = eachDateKey(range).map((date) => {
    const base = { date, isToday: date === today, hasReflection: reflectionDates.has(date) };
    if (date > today) {
      return { ...base, status: "future", answered: 0, expected: null, completion: null, score: null };
    }
    const summary = summarizeDay(
      responsesByDate.get(date) ?? [],
      expectedFor(date, today, activeQuestionIds, recordByDate.get(date))
    );
    const status: HistoryDayStatus = summary.isComplete
      ? "complete"
      : summary.answered > 0
        ? "partial"
        : firstRecordedDate !== null && date >= firstRecordedDate
          ? "none"
          : "before-start";
    return {
      ...base,
      status,
      answered: summary.answered,
      expected: summary.expected,
      completion: summary.completion,
      score: summary.score,
    };
  });

  const leading = (getDay(parseDateKey(range.start)) - weekStartsOn + 7) % 7;
  const cells: (CalendarDay | null)[] = [...Array<null>(leading).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const tracked = days.filter((d) => d.status !== "future" && d.status !== "before-start");
  return {
    range,
    weeks,
    summary: {
      trackedDays: tracked.length,
      recordedDays: days.filter((d) => d.answered > 0).length,
      completeDays: days.filter((d) => d.status === "complete").length,
      reflections: days.filter((d) => d.hasReflection).length,
      averageScore: averageOf(days.map((d) => d.score)),
    },
  };
}

// ---------------------------------------------------------------------------

export type AnswerTone = "good" | "missed" | "na" | "unanswered";

export interface DayDetailItem {
  questionId: string;
  /** The question as it was answered (snapshot), or its current text if unanswered. */
  text: string;
  status: AnswerStatus | null;
  goodAnswer: GoodAnswer;
  tone: AnswerTone;
}

export interface DayDetailGroup {
  categoryId: string;
  name: string;
  items: DayDetailItem[];
}

export interface DayDetail {
  date: DateKey;
  summary: DaySummary;
  groups: DayDetailGroup[];
  /** Only set when the reflection has any text. */
  reflection: Reflection | null;
}

export function toneOf(status: AnswerStatus | null, goodAnswer: GoodAnswer): AnswerTone {
  if (status === null) return "unanswered";
  if (status === "na") return "na";
  return isGoodAnswer({ status, goodAnswer }) ? "good" : "missed";
}

export function buildDayDetail(input: {
  date: DateKey;
  today: DateKey;
  activeQuestionIds: readonly string[];
  responses: readonly DailyResponse[];
  dayRecord: DayRecord | undefined;
  questions: readonly Question[];
  categories: readonly Category[];
  reflection: Reflection | undefined;
}): DayDetail {
  const { date, today, activeQuestionIds, responses, dayRecord } = input;
  const expected = expectedFor(date, today, activeQuestionIds, dayRecord);
  const questionById = new Map(input.questions.map((q) => [q.id, q]));
  const categoryById = new Map(input.categories.map((c) => [c.id, c]));

  type Entry = DayDetailItem & { categoryId: string; categoryName?: string };
  const entries: Entry[] = responses.map((r) => ({
    questionId: r.questionId,
    text: r.questionText,
    status: r.status,
    goodAnswer: r.goodAnswer,
    tone: toneOf(r.status, r.goodAnswer),
    categoryId: r.categoryId,
    categoryName: r.categoryName,
  }));
  const answered = new Set(responses.map((r) => r.questionId));
  for (const id of expected ?? []) {
    if (answered.has(id)) continue;
    const question = questionById.get(id);
    if (!question) continue;
    entries.push({
      questionId: id,
      text: question.text,
      status: null,
      goodAnswer: question.goodAnswer,
      tone: "unanswered",
      categoryId: question.categoryId,
    });
  }

  const groups = new Map<string, DayDetailGroup>();
  for (const { categoryId, categoryName, ...item } of entries) {
    const group = groups.get(categoryId) ?? {
      categoryId,
      name: categoryName || categoryById.get(categoryId)?.name || "Other",
      items: [],
    };
    if (categoryName) group.name = categoryName; // prefer the name used that day
    group.items.push(item);
    groups.set(categoryId, group);
  }

  const categoryRank = (id: string) => categoryById.get(id)?.order ?? Number.MAX_SAFE_INTEGER;
  const questionRank = (id: string) => questionById.get(id)?.order ?? Number.MAX_SAFE_INTEGER;
  const ordered = [...groups.values()]
    .sort((a, b) => categoryRank(a.categoryId) - categoryRank(b.categoryId))
    .map((g) => ({
      ...g,
      items: g.items.sort((a, b) => questionRank(a.questionId) - questionRank(b.questionId)),
    }));

  return {
    date,
    summary: summarizeDay(responses, expected),
    groups: ordered,
    reflection: input.reflection && hasReflectionContent(input.reflection) ? input.reflection : null,
  };
}
