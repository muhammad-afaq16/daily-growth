import { describe, expect, it } from "vitest";
import type { AnswerStatus, DailyResponse, GoodAnswer } from "@/types";
import {
  averageOf,
  formatPercent,
  isAnswerStatus,
  mostMissed,
  pointChange,
  ratio,
  summarizeByCategory,
  summarizeDay,
  tallyResponses,
} from "./scoring";

function response(
  questionId: string,
  status: AnswerStatus,
  extra: Partial<DailyResponse> & { goodAnswer?: GoodAnswer } = {}
): DailyResponse {
  return {
    id: `2026-11-28_${questionId}`,
    date: "2026-11-28",
    questionId,
    questionText: `Question ${questionId}`,
    categoryId: "c1",
    categoryName: "Category 1",
    goodAnswer: "yes",
    status,
    answeredAt: null,
    ...extra,
  };
}

describe("ratio / formatPercent", () => {
  it("returns null instead of 0 when there is no denominator", () => {
    expect(ratio(0, 0)).toBeNull();
    expect(formatPercent(null)).toBe("—");
  });
  it("rounds to whole percent", () => {
    expect(formatPercent(ratio(2, 3))).toBe("67%");
  });
});

describe("tallyResponses", () => {
  it("never counts N/A as failure", () => {
    expect(tallyResponses([response("a", "na"), response("b", "na")])).toEqual({
      good: 0,
      bad: 0,
      na: 2,
    });
  });
  it("respects questions where 'no' is the good answer", () => {
    expect(
      tallyResponses([
        response("a", "no", { goodAnswer: "no" }),
        response("b", "yes", { goodAnswer: "no" }),
      ])
    ).toEqual({ good: 1, bad: 1, na: 0 });
  });
});

describe("summarizeDay", () => {
  const expected = ["a", "b", "c", "d"];

  it("has no score and 0% completion before anything is answered", () => {
    const s = summarizeDay([], expected);
    expect(s.score).toBeNull();
    expect(s.completion).toBe(0);
    expect(s.unanswered).toBe(4);
    expect(s.isComplete).toBe(false);
  });

  it("does not show 100% completion for a partial checklist", () => {
    const s = summarizeDay([response("a", "yes")], expected);
    expect(s.score).toBe(1); // the one scored answer was good…
    expect(s.completion).toBe(0.25); // …but only a quarter is done
    expect(s.isComplete).toBe(false);
  });

  it("excludes N/A and unanswered from the score but counts N/A as answered", () => {
    const s = summarizeDay(
      [response("a", "yes"), response("b", "no"), response("c", "na")],
      expected
    );
    expect(s).toMatchObject({ good: 1, bad: 1, na: 1, answered: 3, unanswered: 1 });
    expect(s.score).toBe(0.5);
    expect(s.completion).toBe(0.75);
  });

  it("is complete when every expected question is answered, N/A included", () => {
    const s = summarizeDay(expected.map((id) => response(id, "na")), expected);
    expect(s.isComplete).toBe(true);
    expect(s.score).toBeNull(); // all N/A: nothing to score
  });

  it("ignores answers to questions outside the expected set (never >100%)", () => {
    const s = summarizeDay([response("a", "yes"), response("zzz", "no")], ["a"]);
    expect(s.answered).toBe(1);
    expect(s.completion).toBe(1);
    expect(s.bad).toBe(0);
  });

  it("reports unknown completion when the expected set is unknown", () => {
    const s = summarizeDay([response("a", "yes"), response("b", "no")], null);
    expect(s.expected).toBeNull();
    expect(s.completion).toBeNull();
    expect(s.unanswered).toBeNull();
    expect(s.isComplete).toBe(false);
    expect(s.score).toBe(0.5);
  });

  it("treats an empty expected set as no data, not 100%", () => {
    const s = summarizeDay([], []);
    expect(s.completion).toBeNull();
    expect(s.isComplete).toBe(false);
  });
});

describe("averageOf", () => {
  it("skips days without data", () => {
    expect(averageOf([1, null, 0.5])).toBe(0.75);
  });
  it("is null when there is no data at all (not 0%)", () => {
    expect(averageOf([null, null])).toBeNull();
    expect(averageOf([])).toBeNull();
  });
});

describe("summarizeByCategory", () => {
  it("pools answers, follows category order and uses the latest name", () => {
    const result = summarizeByCategory(
      [
        response("a", "yes", { categoryId: "c2", categoryName: "Old", date: "2026-11-01" }),
        response("b", "no", { categoryId: "c2", categoryName: "New", date: "2026-11-02" }),
        response("c", "yes", { categoryId: "c1" }),
        response("d", "na", { categoryId: "c1" }),
      ],
      ["c1", "c2"]
    );
    expect(result.map((c) => c.categoryId)).toEqual(["c1", "c2"]);
    expect(result[0]).toMatchObject({ good: 1, na: 1, score: 1 });
    expect(result[1]).toMatchObject({ categoryName: "New", good: 1, bad: 1, score: 0.5 });
  });
});

describe("mostMissed", () => {
  it("counts only bad answers and sorts by frequency", () => {
    const result = mostMissed(
      [
        response("a", "no", { date: "2026-11-01" }),
        response("a", "no", { date: "2026-11-02" }),
        response("b", "no"),
        response("c", "na"),
        response("d", "yes"),
      ],
      5
    );
    expect(result).toEqual([
      { questionId: "a", questionText: "Question a", count: 2, scored: 2 },
      { questionId: "b", questionText: "Question b", count: 1, scored: 1 },
    ]);
  });

  it("reports the denominator, ignores N/A, and can drop one-off misses", () => {
    const result = mostMissed(
      [
        response("a", "no", { date: "2026-11-01" }),
        response("a", "yes", { date: "2026-11-02" }),
        response("a", "na", { date: "2026-11-03" }),
        response("a", "no", { date: "2026-11-04" }),
        response("b", "no"),
      ],
      5,
      { minCount: 2 }
    );
    expect(result).toEqual([{ questionId: "a", questionText: "Question a", count: 2, scored: 3 }]);
  });
});

describe("pointChange", () => {
  it("compares in whole percentage points", () => {
    expect(pointChange(0.74, 0.68)).toBe(6);
    expect(pointChange(0.5, 0.625)).toBe(-13);
  });
  it("is null when either side has no data", () => {
    expect(pointChange(null, 0.5)).toBeNull();
    expect(pointChange(0.5, null)).toBeNull();
  });
});

describe("isAnswerStatus", () => {
  it("accepts only yes / no / na", () => {
    expect(["yes", "no", "na"].every(isAnswerStatus)).toBe(true);
    expect(["Yes", "", null, undefined, 1].some(isAnswerStatus)).toBe(false);
  });
});
