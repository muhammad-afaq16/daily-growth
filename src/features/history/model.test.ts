import { describe, expect, it } from "vitest";
import type { AnswerStatus, Category, DailyResponse, DayRecord, Question, Reflection } from "@/types";
import { emptyReflectionFields } from "@/lib/reflection-fields";
import { buildDayDetail, buildMonth, toneOf } from "./model";

const TODAY = "2026-11-28"; // Saturday
const NOVEMBER = { start: "2026-11-01", end: "2026-11-30" }; // 1 Nov 2026 is a Sunday

const category = (id: string, order: number): Category => ({
  id, name: `${id} (now)`, order, archived: false, createdAt: 0, updatedAt: 0,
});
const question = (id: string, categoryId: string, order: number): Question => ({
  id, categoryId, text: `${id} (now)`, goodAnswer: "yes", active: true, order,
  deletedAt: null, createdAt: 0, updatedAt: 0,
});
const answer = (date: string, q: Question, status: AnswerStatus, extra: Partial<DailyResponse> = {}): DailyResponse => ({
  id: `${date}_${q.id}`, date, questionId: q.id, questionText: `${q.id} (then)`,
  categoryId: q.categoryId, categoryName: `${q.categoryId} (then)`,
  goodAnswer: "yes", status, answeredAt: 0, ...extra,
});
const record = (date: string, ids: string[]): DayRecord => ({ date, questionIds: ids, createdAt: 0, updatedAt: 0 });
const reflection = (date: string, text: string): Reflection => ({
  date, ...emptyReflectionFields(), gratitude: text, createdAt: 0, updatedAt: 0,
});

const q1 = question("q1", "deen", 1);
const q2 = question("q2", "deen", 2);
const q3 = question("q3", "health", 1);
const ids = ["q1", "q2", "q3"];

function month(extra: Partial<Parameters<typeof buildMonth>[0]> = {}) {
  return buildMonth({
    range: NOVEMBER,
    today: TODAY,
    weekStartsOn: 1,
    firstRecordedDate: null,
    activeQuestionIds: ids,
    responses: [],
    dayRecords: [],
    reflections: [],
    ...extra,
  });
}

describe("buildMonth", () => {
  it("lays out weeks starting Monday with padding cells", () => {
    const { weeks } = month();
    expect(weeks).toHaveLength(6); // Sun 1 Nov needs a 6-cell lead-in
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(weeks[0][6]?.date).toBe("2026-11-01");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it("treats a new user's past days as before-start, not missed", () => {
    const { weeks, summary } = month();
    const days = weeks.flat().filter((d) => d !== null);
    expect(days.find((d) => d.date === "2026-11-10")?.status).toBe("before-start");
    expect(days.find((d) => d.date === "2026-11-29")?.status).toBe("future");
    expect(summary).toEqual({ trackedDays: 0, recordedDays: 0, completeDays: 0, reflections: 0, averageScore: null });
  });

  it("classifies complete, partial, none and before-start days", () => {
    const { weeks, summary } = month({
      firstRecordedDate: "2026-11-20",
      responses: [
        ...[q1, q2, q3].map((q) => answer("2026-11-20", q, "yes")),
        answer("2026-11-21", q1, "no"),
      ],
      dayRecords: [record("2026-11-20", ids), record("2026-11-21", ids)],
      reflections: [reflection("2026-11-22", "Family"), reflection("2026-11-23", "   ")],
    });
    const byDate = new Map(weeks.flat().filter((d) => d !== null).map((d) => [d.date, d]));
    expect(byDate.get("2026-11-19")?.status).toBe("before-start");
    expect(byDate.get("2026-11-20")).toMatchObject({ status: "complete", completion: 1, score: 1 });
    expect(byDate.get("2026-11-21")).toMatchObject({ status: "partial", answered: 1, expected: 3, score: 0 });
    expect(byDate.get("2026-11-22")).toMatchObject({ status: "none", hasReflection: true });
    expect(byDate.get("2026-11-23")?.hasReflection).toBe(false); // whitespace only
    expect(summary).toEqual({
      trackedDays: 9, // 20th → 28th
      recordedDays: 2,
      completeDays: 1,
      reflections: 1,
      averageScore: 0.5,
    });
  });

  it("never marks a day without a record (pre-v2 data) as complete", () => {
    const { weeks } = month({
      firstRecordedDate: "2026-11-05",
      responses: [q1, q2, q3].map((q) => answer("2026-11-05", q, "yes")),
    });
    const day = weeks.flat().find((d) => d?.date === "2026-11-05");
    expect(day).toMatchObject({ status: "partial", expected: null, completion: null });
  });

  it("uses the live active set for today", () => {
    const { weeks } = month({ firstRecordedDate: TODAY, responses: [answer(TODAY, q1, "yes")] });
    expect(weeks.flat().find((d) => d?.isToday)).toMatchObject({ status: "partial", expected: 3 });
  });
});

describe("buildDayDetail", () => {
  const deen = category("deen", 1);
  const health = category("health", 2);

  it("uses each answer's snapshot text and lists unanswered expected questions", () => {
    const detail = buildDayDetail({
      date: "2026-11-27",
      today: TODAY,
      activeQuestionIds: ids,
      responses: [answer("2026-11-27", q3, "no"), answer("2026-11-27", q1, "na")],
      dayRecord: record("2026-11-27", ids),
      questions: [q1, q2, q3],
      categories: [health, deen],
      reflection: undefined,
    });
    expect(detail.groups.map((g) => g.name)).toEqual(["deen (then)", "health (then)"]);
    expect(detail.groups[0].items).toEqual([
      { questionId: "q1", text: "q1 (then)", status: "na", goodAnswer: "yes", tone: "na" },
      { questionId: "q2", text: "q2 (now)", status: null, goodAnswer: "yes", tone: "unanswered" },
    ]);
    expect(detail.groups[1].items[0]).toMatchObject({ tone: "missed" });
    expect(detail.summary).toMatchObject({ answered: 2, expected: 3, unanswered: 1, score: 0 });
    expect(detail.reflection).toBeNull();
  });

  it("shows only stored answers when the expected set is unknown", () => {
    const detail = buildDayDetail({
      date: "2026-11-05",
      today: TODAY,
      activeQuestionIds: ids,
      responses: [answer("2026-11-05", q1, "yes")],
      dayRecord: undefined,
      questions: [q1, q2, q3],
      categories: [deen, health],
      reflection: reflection("2026-11-05", "Health"),
    });
    expect(detail.groups.flatMap((g) => g.items.map((i) => i.questionId))).toEqual(["q1"]);
    expect(detail.summary.expected).toBeNull();
    expect(detail.reflection?.gratitude).toBe("Health");
  });

  it("returns an empty day honestly", () => {
    const detail = buildDayDetail({
      date: "2026-11-10",
      today: TODAY,
      activeQuestionIds: ids,
      responses: [],
      dayRecord: undefined,
      questions: [q1],
      categories: [deen],
      reflection: undefined,
    });
    expect(detail.groups).toEqual([]);
    expect(detail.summary).toMatchObject({ answered: 0, expected: null, score: null });
  });
});

describe("toneOf", () => {
  it("respects the good answer", () => {
    expect(toneOf("no", "no")).toBe("good");
    expect(toneOf("yes", "no")).toBe("missed");
    expect(toneOf("na", "yes")).toBe("na");
    expect(toneOf(null, "yes")).toBe("unanswered");
  });
});
