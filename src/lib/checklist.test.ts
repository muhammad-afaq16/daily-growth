import { describe, expect, it } from "vitest";
import type { Category, DayRecord, Question } from "@/types";
import { selectActiveQuestions, selectQuestionsForDate } from "./checklist";

const category = (id: string, order: number, archived = false): Category => ({
  id, name: id.toUpperCase(), order, archived, createdAt: 0, updatedAt: 0,
});
const question = (id: string, categoryId: string, order: number, extra: Partial<Question> = {}): Question => ({
  id, categoryId, text: id, goodAnswer: "yes", active: true, order,
  deletedAt: null, createdAt: 0, updatedAt: 0, ...extra,
});
const record = (ids: string[]): DayRecord => ({
  date: "2026-11-27", questionIds: ids, createdAt: 0, updatedAt: 0,
});
const answered = (questionId: string, categoryId: string) => ({
  questionId, categoryId, categoryName: `${categoryId} (then)`,
});

const deen = category("deen", 1);
const health = category("health", 2);
const archived = category("old", 3, true);
const questions = [
  question("h1", "health", 1),
  question("d2", "deen", 2),
  question("d1", "deen", 1),
  question("off", "deen", 3, { active: false }),
  question("gone", "deen", 4, { deletedAt: 5 }),
  question("a1", "old", 1),
];
const categories = [health, deen, archived];

describe("selectActiveQuestions", () => {
  it("keeps active, non-deleted questions in visible categories, ordered", () => {
    expect(selectActiveQuestions(categories, questions).map((q) => q.id)).toEqual(["d1", "d2", "h1"]);
  });
});

describe("selectQuestionsForDate", () => {
  it("today: the live active set grouped by category order", () => {
    const result = selectQuestionsForDate({ isToday: true, categories, questions, responses: [] });
    expect(result.groups.map((g) => g.category.id)).toEqual(["deen", "health"]);
    expect(result.questionIds).toEqual(["d1", "d2", "h1"]);
  });

  it("today: ignores answers to questions that were deactivated", () => {
    const result = selectQuestionsForDate({
      isToday: true, categories, questions, responses: [answered("off", "deen")],
    });
    expect(result.questionIds).not.toContain("off");
  });

  it("past day with a record: exactly that day's set, even inactive or archived ones", () => {
    const result = selectQuestionsForDate({
      isToday: false, categories, questions, dayRecord: record(["off", "a1", "d1"]), responses: [],
    });
    expect(result.questionIds).toEqual(["d1", "off", "a1"]);
    expect(result.groups.map((g) => g.category.id)).toEqual(["deen", "old"]);
  });

  it("past day without a record: active set plus anything already answered", () => {
    const result = selectQuestionsForDate({
      isToday: false, categories, questions, responses: [answered("off", "deen")],
    });
    expect(result.questionIds).toEqual(["d1", "d2", "off", "h1"]);
  });

  it("never shows deleted questions", () => {
    const result = selectQuestionsForDate({
      isToday: false, categories, questions, dayRecord: record(["gone", "d1"]), responses: [],
    });
    expect(result.questionIds).toEqual(["d1"]);
  });

  it("falls back to the snapshot category name if the category no longer exists", () => {
    const orphan = question("x", "deleted-cat", 1);
    const result = selectQuestionsForDate({
      isToday: false,
      categories,
      questions: [orphan],
      dayRecord: record(["x"]),
      responses: [answered("x", "deleted-cat")],
    });
    expect(result.groups[0].category).toEqual({ id: "deleted-cat", name: "deleted-cat (then)" });
  });

  it("returns no groups when nothing is active", () => {
    const result = selectQuestionsForDate({ isToday: true, categories, questions: [], responses: [] });
    expect(result).toEqual({ groups: [], questionIds: [] });
  });
});
