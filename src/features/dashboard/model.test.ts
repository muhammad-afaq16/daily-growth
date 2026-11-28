import { describe, expect, it } from "vitest";
import type { AnswerStatus, Category, DailyResponse, DayRecord, Question, Reflection } from "@/types";
import { emptyReflectionFields } from "@/lib/reflection-fields";
import { buildDashboard, getDashboardRange, type DashboardInput } from "./model";

// Saturday 28 Nov 2026; week (Mon start) = 23–29 Nov, last week = 16–22 Nov.
const TODAY = "2026-11-28";

const category = (id: string, order: number): Category => ({
  id, name: id.toUpperCase(), order, archived: false, createdAt: 0, updatedAt: 0,
});
const question = (id: string, categoryId: string, order: number): Question => ({
  id, categoryId, text: `Q ${id}`, goodAnswer: "yes", active: true, order,
  deletedAt: null, createdAt: 0, updatedAt: 0,
});
const answer = (date: string, q: Question, status: AnswerStatus): DailyResponse => ({
  id: `${date}_${q.id}`, date, questionId: q.id, questionText: q.text,
  categoryId: q.categoryId, categoryName: q.categoryId.toUpperCase(),
  goodAnswer: "yes", status, answeredAt: 0,
});
const day = (date: string, questions: Question[]): DayRecord => ({
  date, questionIds: questions.map((q) => q.id), createdAt: 0, updatedAt: 0,
});
const reflection = (date: string, extra: Partial<Reflection>): Reflection => ({
  date, ...emptyReflectionFields(), createdAt: 0, updatedAt: 0, ...extra,
});

const deen = category("deen", 1);
const health = category("health", 2);
const q1 = question("q1", "deen", 1);
const q2 = question("q2", "deen", 2);
const q3 = question("q3", "health", 1);
const all = [q1, q2, q3];

function input(extra: Partial<DashboardInput> = {}): DashboardInput {
  return {
    today: TODAY,
    weekStartsOn: 1,
    categories: [deen, health],
    activeQuestions: all,
    responses: [],
    dayRecords: [],
    ...extra,
  };
}

describe("getDashboardRange", () => {
  it("starts at last week's Monday or 14 days back, whichever is earlier", () => {
    expect(getDashboardRange(TODAY, 1)).toEqual({ start: "2026-11-15", end: TODAY });
    // On a Monday, 14 days back is earlier than last week's Monday.
    expect(getDashboardRange("2026-11-23", 1)).toEqual({ start: "2026-11-10", end: "2026-11-23" });
  });
});

describe("buildDashboard", () => {
  it("handles a brand-new user without fake numbers", () => {
    const model = buildDashboard(input());
    expect(model.today).toMatchObject({ answered: 0, expected: 3, score: null, completion: 0 });
    expect(model.week.average).toBeNull();
    expect(model.week.change).toBeNull();
    expect(model.week.days.map((d) => d.status)).toEqual([
      "empty", "empty", "empty", "empty", "empty", "empty", "upcoming",
    ]);
    expect(model.categories.every((c) => c.score === null && c.highlight === null)).toBe(true);
    expect(model.attention).toEqual([]);
    expect(model.attentionHasData).toBe(false);
    expect(model.focus).toBeNull();
    expect(model.reflectionWritten).toBe(false);
  });

  it("summarises today against the live active set, N/A excluded from the score", () => {
    const model = buildDashboard(
      input({ responses: [answer(TODAY, q1, "yes"), answer(TODAY, q2, "na")] })
    );
    expect(model.today).toMatchObject({ answered: 2, expected: 3, good: 1, na: 1, unanswered: 1, score: 1 });
    expect(model.week.days.find((d) => d.isToday)?.status).toBe("partial");
  });

  it("marks complete days and counts them", () => {
    const monday = "2026-11-23";
    const model = buildDashboard(
      input({
        responses: all.map((q) => answer(monday, q, "yes")),
        dayRecords: [day(monday, all)],
      })
    );
    expect(model.week.days[0]).toMatchObject({ date: monday, status: "complete", score: 1 });
    expect(model.week.completeDays).toBe(1);
    expect(model.week.elapsedDays).toBe(6);
  });

  it("treats a pre-v2 day (no day record) as partial, never complete", () => {
    const monday = "2026-11-23";
    const model = buildDashboard(input({ responses: all.map((q) => answer(monday, q, "yes")) }));
    expect(model.week.days[0]).toMatchObject({ status: "partial", expected: null });
  });

  it("compares the week average with the same weekdays last week", () => {
    const model = buildDashboard(
      input({
        responses: [
          answer("2026-11-23", q1, "yes"), // this Mon: 100%
          answer("2026-11-24", q1, "no"), // this Tue: 0%   → average 50%
          answer("2026-11-16", q1, "no"), // last Mon: 0%
          answer("2026-11-17", q1, "no"), // last Tue: 0%   → average 0%
          answer("2026-11-22", q1, "yes"), // last Sun: outside the comparison window
        ],
      })
    );
    expect(model.week.average).toBe(0.5);
    expect(model.week.change).toBe(50);
  });

  it("scores categories for this week with change and highlights", () => {
    const model = buildDashboard(
      input({
        responses: [
          answer("2026-11-24", q1, "yes"),
          answer("2026-11-24", q2, "no"), // deen this week: 50%
          answer("2026-11-24", q3, "yes"), // health this week: 100%
          answer("2026-11-17", q1, "no"),
          answer("2026-11-17", q2, "no"), // deen last week: 0%
        ],
      })
    );
    const [deenTrend, healthTrend] = model.categories;
    expect(deenTrend).toMatchObject({ categoryId: "deen", score: 0.5, change: 50, highlight: "weakest" });
    expect(healthTrend).toMatchObject({ categoryId: "health", score: 1, change: null, highlight: "strongest" });
  });

  it("does not highlight when categories tie", () => {
    const model = buildDashboard(
      input({ responses: [answer(TODAY, q1, "yes"), answer(TODAY, q3, "yes")] })
    );
    expect(model.categories.every((c) => c.highlight === null)).toBe(true);
  });

  it("lists recurring misses (≥2 in 14 days) for questions still asked", () => {
    const old = question("old", "deen", 9);
    const model = buildDashboard(
      input({
        responses: [
          answer("2026-11-20", q1, "no"),
          answer("2026-11-26", q1, "no"),
          answer("2026-11-27", q1, "yes"),
          answer("2026-11-27", q2, "no"), // only once → not a pattern
          answer("2026-11-10", q3, "no"), // outside 14 days
          answer("2026-11-26", q3, "no"),
          answer("2026-11-20", old, "no"),
          answer("2026-11-21", old, "no"), // no longer active → excluded
        ],
      })
    );
    expect(model.attention).toEqual([{ questionId: "q1", questionText: "Q q1", count: 2, scored: 3 }]);
    expect(model.attentionHasData).toBe(true);
  });

  it("uses yesterday's goal as today's focus and detects today's reflection", () => {
    const model = buildDashboard(
      input({
        reflectionYesterday: reflection("2026-11-27", { tomorrowGoal: "  Pray Fajr on time  " }),
        reflectionToday: reflection(TODAY, { gratitude: "Family" }),
      })
    );
    expect(model.focus).toBe("Pray Fajr on time");
    expect(model.reflectionWritten).toBe(true);
  });

  it("omits categories with no active questions", () => {
    const model = buildDashboard(input({ activeQuestions: [q1, q2] }));
    expect(model.categories.map((c) => c.categoryId)).toEqual(["deen"]);
  });
});
