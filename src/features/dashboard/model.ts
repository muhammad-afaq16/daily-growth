/**
 * Dashboard calculations. Pure: raw records in, display-ready numbers out,
 * so every figure is unit-tested and the UI only renders.
 */
import type { Day } from "date-fns";
import type {
  Category,
  DailyResponse,
  DateKey,
  DayRecord,
  Question,
  Reflection,
} from "@/types";
import {
  eachDateKey,
  getWeekRange,
  shiftDateKey,
  type DateRange,
} from "@/lib/dates";
import {
  averageOf,
  mostMissed,
  pointChange,
  scoreOf,
  summarizeDay,
  tallyResponses,
  type DaySummary,
  type MissedQuestion,
} from "@/lib/scoring";
import { hasReflectionContent } from "@/lib/reflection-fields";

/** Window for "needs attention". */
export const ATTENTION_DAYS = 14;
/** A question must be missed at least this often to count as a pattern. */
export const ATTENTION_MIN_MISSES = 2;
const ATTENTION_LIMIT = 3;

export type DayStatus = "complete" | "partial" | "empty" | "upcoming";

export interface WeekDay {
  date: DateKey;
  isToday: boolean;
  status: DayStatus;
  /** 0..1, null when nothing scorable was answered. */
  score: number | null;
  answered: number;
  /** null when the expected set is unknown (pre-v2 data) or the day is upcoming. */
  expected: number | null;
}

export interface CategoryTrend {
  categoryId: string;
  name: string;
  good: number;
  scored: number;
  score: number | null;
  /** Percentage points vs the same days last week; null without data on both sides. */
  change: number | null;
  highlight: "strongest" | "weakest" | null;
}

export interface DashboardModel {
  today: DaySummary;
  week: {
    range: DateRange;
    days: WeekDay[];
    /** Mean of daily scores for elapsed days with data. */
    average: number | null;
    /** Points vs the same weekdays last week. */
    change: number | null;
    completeDays: number;
    elapsedDays: number;
  };
  categories: CategoryTrend[];
  attention: MissedQuestion[];
  /** Whether any yes/no answers exist in the attention window (to word the empty state). */
  attentionHasData: boolean;
  /** Yesterday's "tomorrow's improvement", i.e. today's intention. */
  focus: string | null;
  reflectionWritten: boolean;
}

export interface DashboardInput {
  today: DateKey;
  weekStartsOn: Day;
  /** Non-archived categories, in order. */
  categories: Category[];
  /** Questions asked today (see selectActiveQuestions). */
  activeQuestions: Question[];
  /** Covers at least `getDashboardRange(today, weekStartsOn)`. */
  responses: DailyResponse[];
  dayRecords: DayRecord[];
  reflectionToday?: Reflection;
  reflectionYesterday?: Reflection;
}

/** Everything the dashboard reads: last week's start (or 14 days back) → today. */
export function getDashboardRange(today: DateKey, weekStartsOn: Day): DateRange {
  const previousWeekStart = shiftDateKey(getWeekRange(today, weekStartsOn).start, -7);
  const attentionStart = shiftDateKey(today, -(ATTENTION_DAYS - 1));
  return {
    start: previousWeekStart < attentionStart ? previousWeekStart : attentionStart,
    end: today,
  };
}

export function buildDashboard(input: DashboardInput): DashboardModel {
  const { today, weekStartsOn, categories, activeQuestions, responses, dayRecords } = input;
  const activeIds = activeQuestions.map((q) => q.id);
  const activeIdSet = new Set(activeIds);

  const responsesByDate = new Map<DateKey, DailyResponse[]>();
  for (const response of responses) {
    responsesByDate.set(response.date, [...(responsesByDate.get(response.date) ?? []), response]);
  }
  const expectedByDate = new Map(dayRecords.map((d) => [d.date, d.questionIds]));

  // Today always uses the live active set; past days use their snapshot.
  const summarize = (date: DateKey): DaySummary =>
    summarizeDay(
      responsesByDate.get(date) ?? [],
      date === today ? activeIds : (expectedByDate.get(date) ?? null)
    );

  // ---- This week vs the same days last week ----
  const range = getWeekRange(today, weekStartsOn);
  const days: WeekDay[] = eachDateKey(range).map((date) => {
    if (date > today) {
      return { date, isToday: false, status: "upcoming", score: null, answered: 0, expected: null };
    }
    const summary = summarize(date);
    return {
      date,
      isToday: date === today,
      status: summary.isComplete ? "complete" : summary.answered > 0 ? "partial" : "empty",
      score: summary.score,
      answered: summary.answered,
      expected: summary.expected,
    };
  });
  const elapsed = eachDateKey({ start: range.start, end: today });
  const average = averageOf(elapsed.map((date) => summarize(date).score));
  const previousAverage = averageOf(elapsed.map((date) => summarize(shiftDateKey(date, -7)).score));

  // ---- Categories: this week so far vs the same days last week (pooled) ----
  const thisWeek = responses.filter((r) => r.date >= range.start && r.date <= today);
  const lastWeekRange = { start: shiftDateKey(range.start, -7), end: shiftDateKey(today, -7) };
  const lastWeek = responses.filter(
    (r) => r.date >= lastWeekRange.start && r.date <= lastWeekRange.end
  );
  const askedCategoryIds = new Set(activeQuestions.map((q) => q.categoryId));
  const trends: CategoryTrend[] = categories
    .filter((c) => askedCategoryIds.has(c.id))
    .map((category) => {
      const current = tallyResponses(thisWeek.filter((r) => r.categoryId === category.id));
      const previous = tallyResponses(lastWeek.filter((r) => r.categoryId === category.id));
      const score = scoreOf(current);
      return {
        categoryId: category.id,
        name: category.name,
        good: current.good,
        scored: current.good + current.bad,
        score,
        change: pointChange(score, scoreOf(previous)),
        highlight: null,
      };
    });
  markExtremes(trends);

  // ---- Needs attention: recurring misses on questions still being asked ----
  const attentionStart = shiftDateKey(today, -(ATTENTION_DAYS - 1));
  const attentionResponses = responses.filter(
    (r) => r.date >= attentionStart && activeIdSet.has(r.questionId)
  );
  const attention = mostMissed(attentionResponses, ATTENTION_LIMIT, {
    minCount: ATTENTION_MIN_MISSES,
  });

  const focus = input.reflectionYesterday?.tomorrowGoal.trim() || null;

  return {
    today: summarize(today),
    week: {
      range,
      days,
      average,
      change: pointChange(average, previousAverage),
      completeDays: days.filter((d) => d.status === "complete").length,
      elapsedDays: elapsed.length,
    },
    categories: trends,
    attention,
    attentionHasData: attentionResponses.some((r) => r.status !== "na"),
    focus,
    reflectionWritten: hasReflectionContent(input.reflectionToday),
  };
}

/** Labels the best and worst category, only when there's a real difference. */
function markExtremes(trends: CategoryTrend[]) {
  const scored = trends.filter((t) => t.score !== null);
  if (scored.length < 2) return;
  const sorted = [...scored].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  if (best.score === worst.score) return;
  best.highlight = "strongest";
  worst.highlight = "weakest";
}
