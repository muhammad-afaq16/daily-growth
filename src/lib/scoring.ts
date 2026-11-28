/**
 * Single source of truth for every number the app shows.
 *
 * Definitions:
 * - Answered   = questions with yes / no / N/A.
 * - Completion = answered ÷ questions expected that day.
 * - Score      = good answers ÷ (good + bad). N/A and unanswered are excluded,
 *                so they never count as failure.
 * - Any ratio with a zero denominator is `null` ("no data"), never 0% or 100%.
 */
import type { AnswerStatus, DailyResponse } from "@/types";

type ScorableResponse = Pick<DailyResponse, "status" | "goodAnswer">;

export function isScored(status: AnswerStatus): boolean {
  return status !== "na";
}

export function isGoodAnswer(response: ScorableResponse): boolean {
  return response.status === response.goodAnswer;
}

/** part ÷ total in 0..1, or null when there is nothing to divide by. */
export function ratio(part: number, total: number): number | null {
  return total > 0 ? part / total : null;
}

export function toPercent(value: number | null): number | null {
  return value === null ? null : Math.round(value * 100);
}

export function formatPercent(value: number | null): string {
  const percent = toPercent(value);
  return percent === null ? "—" : `${percent}%`;
}

export interface Tally {
  good: number;
  bad: number;
  na: number;
}

export function tallyResponses(responses: readonly ScorableResponse[]): Tally {
  const tally: Tally = { good: 0, bad: 0, na: 0 };
  for (const response of responses) {
    if (!isScored(response.status)) tally.na += 1;
    else if (isGoodAnswer(response)) tally.good += 1;
    else tally.bad += 1;
  }
  return tally;
}

export function scoreOf(tally: Tally): number | null {
  return ratio(tally.good, tally.good + tally.bad);
}

export interface DaySummary extends Tally {
  /** Questions expected that day; null when unknown (no day record). */
  expected: number | null;
  answered: number;
  unanswered: number | null;
  /** 0..1, null when expected is unknown or zero. */
  completion: number | null;
  /** 0..1, null when nothing scorable was answered. */
  score: number | null;
  isComplete: boolean;
}

/**
 * Summarises one day. When the expected question set is known, only answers
 * to those questions count, so a question deactivated mid-day can never push
 * completion above 100%. When unknown, every stored answer counts.
 */
export function summarizeDay(
  responses: readonly Pick<DailyResponse, "questionId" | "status" | "goodAnswer">[],
  expectedQuestionIds: readonly string[] | null
): DaySummary {
  const expectedSet = expectedQuestionIds ? new Set(expectedQuestionIds) : null;
  const byQuestion = new Map<string, ScorableResponse>();
  for (const response of responses) {
    if (!expectedSet || expectedSet.has(response.questionId)) {
      byQuestion.set(response.questionId, response);
    }
  }

  const counted = [...byQuestion.values()];
  const tally = tallyResponses(counted);
  const answered = counted.length;
  const expected = expectedSet ? expectedSet.size : null;
  const unanswered = expected === null ? null : expected - answered;

  return {
    ...tally,
    expected,
    answered,
    unanswered,
    completion: expected === null ? null : ratio(answered, expected),
    score: scoreOf(tally),
    isComplete: expected !== null && expected > 0 && unanswered === 0,
  };
}

/** Mean of the non-null values; null when there are none. */
export function averageOf(values: readonly (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null);
  if (present.length === 0) return null;
  return present.reduce((sum, v) => sum + v, 0) / present.length;
}

export interface CategoryPerformance extends Tally {
  categoryId: string;
  /** Name from the most recent answer, so renames show the current name. */
  categoryName: string;
  score: number | null;
}

/**
 * Pooled performance per category (every answer weighs the same).
 * Ordered by `categoryOrder` when given; unknown categories go last.
 */
export function summarizeByCategory(
  responses: readonly Pick<
    DailyResponse,
    "date" | "categoryId" | "categoryName" | "status" | "goodAnswer"
  >[],
  categoryOrder: readonly string[] = []
): CategoryPerformance[] {
  const groups = new Map<string, { name: string; latest: string; items: ScorableResponse[] }>();
  for (const response of responses) {
    const group = groups.get(response.categoryId) ?? {
      name: response.categoryName,
      latest: response.date,
      items: [],
    };
    if (response.date >= group.latest) {
      group.latest = response.date;
      group.name = response.categoryName;
    }
    group.items.push(response);
    groups.set(response.categoryId, group);
  }

  const rank = (id: string) => {
    const index = categoryOrder.indexOf(id);
    return index === -1 ? Number.MAX_SAFE_INTEGER : index;
  };

  return [...groups.entries()]
    .map(([categoryId, group]) => {
      const tally = tallyResponses(group.items);
      return { categoryId, categoryName: group.name, ...tally, score: scoreOf(tally) };
    })
    .sort((a, b) => rank(a.categoryId) - rank(b.categoryId));
}

export interface MissedQuestion {
  questionId: string;
  questionText: string;
  /** Days the question was answered with the "bad" answer. */
  count: number;
  /** Days it was answered yes/no (N/A excluded) — the denominator for `count`. */
  scored: number;
}

/**
 * Questions answered "badly" most often, most frequent first (ties: higher
 * miss rate, then text). `minCount` filters out one-off misses.
 */
export function mostMissed(
  responses: readonly Pick<
    DailyResponse,
    "date" | "questionId" | "questionText" | "status" | "goodAnswer"
  >[],
  limit: number,
  { minCount = 1 }: { minCount?: number } = {}
): MissedQuestion[] {
  const stats = new Map<string, MissedQuestion & { latest: string }>();
  for (const response of responses) {
    if (!isScored(response.status)) continue;
    const entry = stats.get(response.questionId) ?? {
      questionId: response.questionId,
      questionText: response.questionText,
      count: 0,
      scored: 0,
      latest: response.date,
    };
    entry.scored += 1;
    if (!isGoodAnswer(response)) entry.count += 1;
    if (response.date >= entry.latest) {
      entry.latest = response.date;
      entry.questionText = response.questionText;
    }
    stats.set(response.questionId, entry);
  }
  return [...stats.values()]
    .filter((q) => q.count >= Math.max(1, minCount))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.count / b.scored - a.count / a.scored ||
        a.questionText.localeCompare(b.questionText)
    )
    .slice(0, limit)
    .map(({ questionId, questionText, count, scored }) => ({ questionId, questionText, count, scored }));
}

/** Change between two ratios in whole percentage points; null if either is missing. */
export function pointChange(current: number | null, previous: number | null): number | null {
  const a = toPercent(current);
  const b = toPercent(previous);
  return a === null || b === null ? null : a - b;
}

/**
 * Best and worst items by score, or null when fewer than two have data or
 * all scores tie (no meaningful "strongest" / "weakest").
 */
export function findExtremes<T>(
  items: readonly T[],
  scoreOf: (item: T) => number | null
): { best: T; worst: T } | null {
  const scored = items.filter((item) => scoreOf(item) !== null);
  if (scored.length < 2) return null;
  const sorted = [...scored].sort((a, b) => (scoreOf(b) ?? 0) - (scoreOf(a) ?? 0));
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return scoreOf(best) === scoreOf(worst) ? null : { best, worst };
}

export function isAnswerStatus(value: unknown): value is AnswerStatus {
  return value === "yes" || value === "no" || value === "na";
}
