import { describe, expect, it } from "vitest";
import { buildQuestionBank } from "./seed";

describe("buildQuestionBank", () => {
  const { categories, questions } = buildQuestionBank(1000);

  it("contains all 8 categories and 76 questions from Question.txt", () => {
    expect(categories).toHaveLength(8);
    expect(questions).toHaveLength(76);
  });

  it("activates a starter set of 25–30 questions", () => {
    const active = questions.filter((q) => q.active).length;
    expect(active).toBeGreaterThanOrEqual(25);
    expect(active).toBeLessThanOrEqual(30);
  });

  it("has at least one active question in every category", () => {
    for (const category of categories) {
      expect(questions.some((q) => q.categoryId === category.id && q.active)).toBe(true);
    }
  });

  it("uses unique, stable ids", () => {
    expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length);
    expect(new Set(categories.map((c) => c.id)).size).toBe(categories.length);
    expect(questions[0].id).toBe("deen-salah-01");
  });

  it("orders questions within each category starting at 1", () => {
    const deen = questions.filter((q) => q.categoryId === "deen-salah");
    expect(deen.map((q) => q.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
