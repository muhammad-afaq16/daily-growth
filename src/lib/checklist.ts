import type { Category, Question } from "@/types";

/**
 * The questions asked on the checklist: active, not deleted, and in an
 * existing, non-archived category. Sorted by category order, then question
 * order. Every screen must use this so counts agree everywhere.
 */
export function selectActiveQuestions(
  categories: readonly Category[],
  questions: readonly Question[]
): Question[] {
  const categoryOrder = new Map(
    categories.filter((c) => !c.archived).map((c) => [c.id, c.order])
  );
  return questions
    .filter(
      (q) => q.active && q.deletedAt === null && categoryOrder.has(q.categoryId)
    )
    .sort(
      (a, b) =>
        (categoryOrder.get(a.categoryId) ?? 0) -
          (categoryOrder.get(b.categoryId) ?? 0) || a.order - b.order
    );
}
