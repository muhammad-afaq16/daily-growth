/**
 * Analytics calculations. Pure: stored records in, numbers out.
 *
 * Definitions (shown in the UI next to each figure):
 * - Tracked day      : from your first record up to today.
 * - Average score    : mean of daily scores (days with ≥1 Yes/No answer).
 * - Completion       : answered ÷ expected, pooled over days you started
 *                      (≥1 answer, expected set known). Fully skipped days
 *                      show up in "complete days" instead.
 * - Unanswered       : expected − answered on those same started days.
 * - Complete days    : days where every expected question was answered.
 * - Category score   : good ÷ (good + missed), pooled over the period.
 */
import { addMonths, getDay, type Day } from "date-fns";
import type { DailyResponse, DateKey, DayRecord } from "@/types";
import {
  eachDateKey,
  getMonthRange,
  getWeekRange,
  parseDateKey,
  shiftDateKey,
  toDateKey,
  type DateRange,
} from "@/lib/dates";
import {
  averageOf,
  findExtremes,
  mostMissed,
  pointChange,
  ratio,
  summarizeByCategory,
  summarizeDay,
  tallyResponses,
  scoreOf,
  type MissedQuestion,
} from "@/lib/scoring";

export type PeriodKind = "week" | "month" | "90d" | "all";

export interface Period {
  kind: PeriodKind;
  offset: number;
  /** End is never after today. */
  range: DateRange;
  /** Same-length window just before; null for "all". */
  previous: DateRange | null;
  canGoBack: boolean;
  canGoForward: boolean;
}

/** Past periods for week/month go further back; daily trends switch to weekly beyond this. */
const DAILY_POINT_LIMIT = 62;
const WEEKDAY_MIN_DAYS = 14;
const CATEGORY_TREND_MIN_DAYS = 28;

const minKey = (a: DateKey, b: DateKey) => (a < b ? a : b);
const dayCount = ({ start, end }: DateRange) => eachDateKey({ start, end }).length;

export function getPeriod(
  kind: PeriodKind,
  offset: number,
  today: DateKey,
  weekStartsOn: Day,
  firstRecordedDate: DateKey | null
): Period {
  let range: DateRange;
  let previous: DateRange | null;

  if (kind === "week") {
    const week = getWeekRange(shiftDateKey(today, -7 * offset), weekStartsOn);
    range = { start: week.start, end: minKey(week.end, today) };
    previous = { start: shiftDateKey(range.start, -7), end: shiftDateKey(range.end, -7) };
  } else if (kind === "month") {
    const anchor = addMonths(parseDateKey(today), -offset);
    const month = getMonthRange(toDateKey(anchor));
    range = { start: month.start, end: minKey(month.end, today) };
    const before = getMonthRange(toDateKey(addMonths(anchor, -1)));
    previous = {
      start: before.start,
      end: minKey(shiftDateKey(before.start, dayCount(range) - 1), before.end),
    };
  } else if (kind === "90d") {
    range = { start: shiftDateKey(today, -89), end: today };
    previous = { start: shiftDateKey(today, -179), end: shiftDateKey(today, -90) };
  } else {
    range = { start: minKey(firstRecordedDate ?? today, today), end: today };
    previous = null;
  }

  const stepped = kind === "week" || kind === "month";
  return {
    kind,
    offset: stepped ? offset : 0,
    range,
    previous,
    canGoBack: stepped && firstRecordedDate !== null && range.start > firstRecordedDate,
    canGoForward: stepped && offset > 0,
  };
}

/** The span of records `buildAnalytics` needs (current + comparison period). */
export function getQueryRange(period: Period): DateRange {
  return { start: period.previous?.start ?? period.range.start, end: period.range.end };
}

// ---------------------------------------------------------------------------

export type DayPointStatus = "complete" | "partial" | "none" | "untracked";

export interface TrendPoint {
  /** Day key, or the week's first day when grouped. */
  key: DateKey;
  end: DateKey;
  unit: "day" | "week";
  /** 0..1 (mean of daily scores in the bucket); null without data. */
  score: number | null;
  /** For days: completion status. For weeks: complete when every tracked day was. */
  status: DayPointStatus;
  answered: number;
  expected: number | null;
}

export interface CategoryComparison {
  categoryId: string;
  name: string;
  score: number | null;
  previousScore: number | null;
  change: number | null;
  good: number;
  scored: number;
  highlight: "strongest" | "weakest" | null;
}

export interface WeekdayScore {
  weekday: number;
  date: DateKey; // a representative date, for formatting the label
  score: number | null;
  days: number;
}

export interface CategoryTrendSeries {
  categoryId: string;
  name: string;
  points: { key: DateKey; score: number | null }[];
}

export interface AnalyticsModel {
  trend: TrendPoint[];
  headline: {
    averageScore: number | null;
    scoreChange: number | null;
    daysWithScore: number;
    completion: number | null;
    answered: number;
    expected: number;
    completeDays: number;
    trackedDays: number;
    reflectionDays: number;
  };
  breakdown: { good: number; missed: number; na: number; unanswered: number };
  categories: CategoryComparison[];
  weaknesses: MissedQuestion[];
  /** null until there are enough tracked days to be meaningful. */
  weekdays: WeekdayScore[] | null;
  categoryTrends: CategoryTrendSeries[] | null;
}

export interface AnalyticsInput {
  period: Period;
  today: DateKey;
  weekStartsOn: Day;
  firstRecordedDate: DateKey | null;
  activeQuestionIds: readonly string[];
  /** Category ids in display order. */
  categoryOrder: readonly string[];
  /** Must cover `getQueryRange(period)`. */
  responses: readonly DailyResponse[];
  dayRecords: readonly DayRecord[];
  /** Dates with a non-empty reflection. */
  reflectionDates: readonly DateKey[];
}

interface DayStat {
  date: DateKey;
  tracked: boolean;
  status: DayPointStatus;
  score: number | null;
  answered: number;
  expected: number | null;
}

export function buildAnalytics(input: AnalyticsInput): AnalyticsModel {
  const { period, today, weekStartsOn, firstRecordedDate, activeQuestionIds, categoryOrder } = input;
  const responsesByDate = new Map<DateKey, DailyResponse[]>();
  for (const r of input.responses) responsesByDate.set(r.date, [...(responsesByDate.get(r.date) ?? []), r]);
  const recordByDate = new Map(input.dayRecords.map((d) => [d.date, d]));
  const reflectionDates = new Set(input.reflectionDates);
  const inRange = (r: { date: DateKey }, range: DateRange) => r.date >= range.start && r.date <= range.end;

  const dayStat = (date: DateKey): DayStat => {
    const tracked = firstRecordedDate !== null && date >= firstRecordedDate && date <= today;
    const summary = summarizeDay(
      responsesByDate.get(date) ?? [],
      date === today ? activeQuestionIds : (recordByDate.get(date)?.questionIds ?? null)
    );
    return {
      date,
      tracked,
      status: !tracked
        ? "untracked"
        : summary.isComplete
          ? "complete"
          : summary.answered > 0
            ? "partial"
            : "none",
      score: summary.score,
      answered: summary.answered,
      expected: summary.expected,
    };
  };

  const days = eachDateKey(period.range).map(dayStat);
  const tracked = days.filter((d) => d.tracked);
  const current = input.responses.filter((r) => inRange(r, period.range));
  const previousRange = period.previous;
  const previous = previousRange ? input.responses.filter((r) => inRange(r, previousRange)) : [];

  // ---- Headline ----
  const averageScore = averageOf(days.map((d) => d.score));
  const previousAverage = previousRange
    ? averageOf(eachDateKey(previousRange).map((date) => dayStat(date).score))
    : null;
  // Days you started (≥1 answer) with a known expected set. A not-yet-started
  // today or a skipped day doesn't drag completion to 0% — those show up in
  // "complete days" instead.
  const known = tracked.filter((d) => d.expected !== null && d.answered > 0);
  const answered = known.reduce((sum, d) => sum + d.answered, 0);
  const expected = known.reduce((sum, d) => sum + (d.expected ?? 0), 0);

  // ---- Breakdown (unanswered only where the expected set is known) ----
  const tally = tallyResponses(current);
  const unanswered = known.reduce((sum, d) => sum + Math.max(0, (d.expected ?? 0) - d.answered), 0);

  // ---- Trend ----
  const trend: TrendPoint[] =
    days.length <= DAILY_POINT_LIMIT
      ? days.map((d) => ({
          key: d.date,
          end: d.date,
          unit: "day",
          score: d.score,
          status: d.status,
          answered: d.answered,
          expected: d.expected,
        }))
      : groupByWeek(days, weekStartsOn).map((week) => {
          const trackedDays = week.filter((d) => d.tracked);
          return {
            key: week[0].date,
            end: week[week.length - 1].date,
            unit: "week",
            score: averageOf(week.map((d) => d.score)),
            status:
              trackedDays.length === 0
                ? "untracked"
                : trackedDays.every((d) => d.status === "complete")
                  ? "complete"
                  : trackedDays.some((d) => d.answered > 0)
                    ? "partial"
                    : "none",
            answered: week.reduce((sum, d) => sum + d.answered, 0),
            expected: week.every((d) => d.expected !== null)
              ? week.reduce((sum, d) => sum + (d.expected ?? 0), 0)
              : null,
          };
        });

  // ---- Categories: this period vs previous ----
  const currentByCategory = new Map(summarizeByCategory(current, categoryOrder).map((c) => [c.categoryId, c]));
  const previousByCategory = new Map(summarizeByCategory(previous, categoryOrder).map((c) => [c.categoryId, c]));
  const categoryIds = [...new Set([...currentByCategory.keys(), ...previousByCategory.keys()])];
  const rank = (id: string) => {
    const i = categoryOrder.indexOf(id);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const categories: CategoryComparison[] = categoryIds
    .sort((a, b) => rank(a) - rank(b))
    .map((id) => {
      const now = currentByCategory.get(id);
      const before = previousByCategory.get(id);
      return {
        categoryId: id,
        name: now?.categoryName ?? before?.categoryName ?? "Other",
        score: now?.score ?? null,
        previousScore: before?.score ?? null,
        change: pointChange(now?.score ?? null, before?.score ?? null),
        good: now?.good ?? 0,
        scored: (now?.good ?? 0) + (now?.bad ?? 0),
        highlight: null,
      };
    });
  const extremes = findExtremes(categories, (c) => c.score);
  if (extremes) {
    extremes.best.highlight = "strongest";
    extremes.worst.highlight = "weakest";
  }

  // ---- Weekday pattern ----
  let weekdays: WeekdayScore[] | null = null;
  if (tracked.length >= WEEKDAY_MIN_DAYS) {
    weekdays = Array.from({ length: 7 }, (_, i) => {
      const weekday = (weekStartsOn + i) % 7;
      const matching = tracked.filter((d) => getDay(parseDateKey(d.date)) === weekday);
      return {
        weekday,
        date: matching[0]?.date ?? period.range.start,
        score: averageOf(matching.map((d) => d.score)),
        days: matching.filter((d) => d.score !== null).length,
      };
    });
  }

  // ---- Category trends (weekly, pooled) ----
  let categoryTrends: CategoryTrendSeries[] | null = null;
  if (days.length >= CATEGORY_TREND_MIN_DAYS) {
    const weeks = groupByWeek(days, weekStartsOn);
    categoryTrends = categories
      .filter((c) => currentByCategory.has(c.categoryId))
      .map((c) => ({
        categoryId: c.categoryId,
        name: c.name,
        points: weeks.map((week) => {
          const range = { start: week[0].date, end: week[week.length - 1].date };
          const rows = current.filter((r) => r.categoryId === c.categoryId && inRange(r, range));
          return { key: range.start, score: scoreOf(tallyResponses(rows)) };
        }),
      }));
  }

  return {
    trend,
    headline: {
      averageScore,
      scoreChange: pointChange(averageScore, previousAverage),
      daysWithScore: days.filter((d) => d.score !== null).length,
      completion: ratio(answered, expected),
      answered,
      expected,
      completeDays: tracked.filter((d) => d.status === "complete").length,
      trackedDays: tracked.length,
      reflectionDays: tracked.filter((d) => reflectionDates.has(d.date)).length,
    },
    breakdown: { good: tally.good, missed: tally.bad, na: tally.na, unanswered },
    categories,
    weaknesses: mostMissed(current, 5, { minCount: 2 }),
    weekdays,
    categoryTrends,
  };
}

function groupByWeek<T extends { date: DateKey }>(days: readonly T[], weekStartsOn: Day): T[][] {
  const weeks = new Map<DateKey, T[]>();
  for (const day of days) {
    const key = getWeekRange(day.date, weekStartsOn).start;
    weeks.set(key, [...(weeks.get(key) ?? []), day]);
  }
  return [...weeks.values()];
}
