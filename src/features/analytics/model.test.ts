import { describe, expect, it } from "vitest";
import type { AnswerStatus, DailyResponse, DayRecord } from "@/types";
import { eachDateKey, shiftDateKey } from "@/lib/dates";
import { buildAnalytics, getPeriod, getQueryRange, type AnalyticsInput, type Period } from "./model";

const TODAY = "2026-11-28"; // Saturday

function answer(date: string, questionId: string, status: AnswerStatus, categoryId = "deen"): DailyResponse {
  return {
    id: `${date}_${questionId}`, date, questionId, questionText: `Q ${questionId}`,
    categoryId, categoryName: categoryId.toUpperCase(), goodAnswer: "yes", status, answeredAt: 0,
  };
}
const record = (date: string, ids: string[]): DayRecord => ({ date, questionIds: ids, createdAt: 0, updatedAt: 0 });

function analytics(period: Period, extra: Partial<AnalyticsInput> = {}) {
  return buildAnalytics({
    period,
    today: TODAY,
    weekStartsOn: 1,
    firstRecordedDate: "2026-10-01",
    activeQuestionIds: ["q1", "q2"],
    categoryOrder: ["deen", "health"],
    responses: [],
    dayRecords: [],
    reflectionDates: [],
    ...extra,
  });
}

describe("getPeriod", () => {
  it("current week ends today and compares with the same days last week", () => {
    const p = getPeriod("week", 0, TODAY, 1, "2026-10-01");
    expect(p.range).toEqual({ start: "2026-11-23", end: TODAY });
    expect(p.previous).toEqual({ start: "2026-11-16", end: "2026-11-21" });
    expect(p).toMatchObject({ canGoBack: true, canGoForward: false });
  });

  it("past weeks are complete weeks", () => {
    const p = getPeriod("week", 1, TODAY, 1, "2026-10-01");
    expect(p.range).toEqual({ start: "2026-11-16", end: "2026-11-22" });
    expect(p.previous).toEqual({ start: "2026-11-09", end: "2026-11-15" });
    expect(p.canGoForward).toBe(true);
  });

  it("current month compares with the same number of days last month", () => {
    const p = getPeriod("month", 0, TODAY, 1, null);
    expect(p.range).toEqual({ start: "2026-11-01", end: TODAY });
    expect(p.previous).toEqual({ start: "2026-10-01", end: "2026-10-28" });
    expect(p.canGoBack).toBe(false); // nothing recorded before
  });

  it("a past 31-day month compares with a shorter previous month without overflowing", () => {
    const p = getPeriod("month", 9, "2026-12-15", 1, "2026-01-01"); // March 2026
    expect(p.range).toEqual({ start: "2026-03-01", end: "2026-03-31" });
    expect(p.previous).toEqual({ start: "2026-02-01", end: "2026-02-28" });
  });

  it("90 days and all-time windows", () => {
    expect(getPeriod("90d", 3, TODAY, 1, null)).toMatchObject({
      offset: 0,
      range: { start: "2026-08-31", end: TODAY },
      previous: { start: "2026-06-02", end: "2026-08-30" },
    });
    expect(getPeriod("all", 0, TODAY, 1, "2026-10-01")).toMatchObject({
      range: { start: "2026-10-01", end: TODAY },
      previous: null,
      canGoBack: false,
    });
  });

  it("query range covers the comparison period", () => {
    expect(getQueryRange(getPeriod("week", 0, TODAY, 1, null))).toEqual({ start: "2026-11-16", end: TODAY });
  });
});

describe("buildAnalytics", () => {
  const week = getPeriod("week", 0, TODAY, 1, "2026-10-01"); // 23–28 Nov

  it("reports no data honestly", () => {
    const m = analytics(week);
    expect(m.headline).toMatchObject({
      averageScore: null, scoreChange: null, completion: null, completeDays: 0, trackedDays: 6,
    });
    expect(m.breakdown).toEqual({ good: 0, missed: 0, na: 0, unanswered: 0 }); // nothing started
    expect(m.trend).toHaveLength(6);
    expect(m.categories).toEqual([]);
    expect(m.weekdays).toBeNull();
  });

  it("computes score, completion and breakdown with explicit denominators", () => {
    const m = analytics(week, {
      responses: [
        answer("2026-11-23", "q1", "yes"),
        answer("2026-11-23", "q2", "yes"), // Mon: complete, 100%
        answer("2026-11-24", "q1", "no"),
        answer("2026-11-24", "q2", "na"), // Tue: complete, 0%
        answer("2026-11-25", "q1", "yes"), // Wed: partial, 100%
      ],
      dayRecords: [
        record("2026-11-23", ["q1", "q2"]),
        record("2026-11-24", ["q1", "q2"]),
        record("2026-11-25", ["q1", "q2"]),
      ],
      reflectionDates: ["2026-11-23", "2026-11-01"],
    });
    expect(m.headline.averageScore).toBeCloseTo(2 / 3);
    expect(m.headline.daysWithScore).toBe(3);
    // Started days: Mon, Tue, Wed (6 expected) → 5 of 6. Today (not started) is excluded.
    expect(m.headline).toMatchObject({ answered: 5, expected: 6, completeDays: 2, reflectionDays: 1 });
    expect(m.headline.completion).toBe(5 / 6);
    expect(m.breakdown).toEqual({ good: 3, missed: 1, na: 1, unanswered: 1 });
    expect(m.trend.map((t) => t.status)).toEqual(["complete", "complete", "partial", "none", "none", "none"]);
  });

  it("compares the average with the previous period", () => {
    const m = analytics(week, {
      responses: [answer("2026-11-23", "q1", "yes"), answer("2026-11-16", "q1", "no")],
    });
    expect(m.headline.scoreChange).toBe(100);
  });

  it("does not count days before the first record as tracked", () => {
    const m = analytics(week, { firstRecordedDate: "2026-11-26" });
    expect(m.headline.trackedDays).toBe(3);
    expect(m.trend.filter((t) => t.status === "untracked")).toHaveLength(3);
  });

  it("compares categories, flags extremes, and finds recurring misses", () => {
    const m = analytics(week, {
      responses: [
        answer("2026-11-23", "q1", "no"),
        answer("2026-11-24", "q1", "no"),
        answer("2026-11-25", "q1", "yes"), // deen: 1/3
        answer("2026-11-23", "h1", "yes", "health"), // health: 1/1
        answer("2026-11-17", "q1", "yes"), // deen last week: 1/1
      ],
    });
    expect(m.categories).toEqual([
      expect.objectContaining({ categoryId: "deen", good: 1, scored: 3, previousScore: 1, change: -67, highlight: "weakest" }),
      expect.objectContaining({ categoryId: "health", score: 1, previousScore: null, change: null, highlight: "strongest" }),
    ]);
    expect(m.weaknesses).toEqual([{ questionId: "q1", questionText: "Q q1", count: 2, scored: 3 }]);
  });

  it("groups long periods into weekly points and adds weekday + category trends", () => {
    const all = getPeriod("all", 0, TODAY, 1, "2026-08-01");
    const responses = eachDateKey({ start: "2026-08-01", end: TODAY }).map((date, i) =>
      answer(date, "q1", i % 7 === 0 ? "no" : "yes")
    );
    const m = analytics(all, { firstRecordedDate: "2026-08-01", responses });
    expect(m.trend.every((t) => t.unit === "week")).toBe(true);
    expect(m.trend[0]).toMatchObject({ key: "2026-08-01", end: "2026-08-02" }); // partial first week
    expect(m.trend[1]).toMatchObject({ key: "2026-08-03", end: "2026-08-09" }); // Monday → Sunday
    expect(m.weekdays).toHaveLength(7);
    expect(m.weekdays?.[0].weekday).toBe(1); // Monday first
    expect(m.weekdays?.some((w) => w.score !== null && w.score < 1)).toBe(true);
    expect(m.categoryTrends?.[0]).toMatchObject({ categoryId: "deen" });
    expect(m.categoryTrends?.[0].points.length).toBe(m.trend.length);
  });

  it("only shows the weekday pattern with at least 14 tracked days", () => {
    const month = getPeriod("month", 0, TODAY, 1, shiftDateKey(TODAY, -10));
    expect(analytics(month, { firstRecordedDate: shiftDateKey(TODAY, -10) }).weekdays).toBeNull();
    expect(analytics(month, { firstRecordedDate: "2026-11-01" }).weekdays).not.toBeNull();
  });
});
