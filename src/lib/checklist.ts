import type { Category, DailyResponse, DayRecord, Question } from "@/types";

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

export interface ChecklistGroup {
  category: Pick<Category, "id" | "name">;
  questions: Question[];
}

export interface ChecklistForDate {
  groups: ChecklistGroup[];
  /** Flat, ordered ids of every question shown (the day's expected set). */
  questionIds: string[];
}

/**
 * Which questions to show for a date:
 * - today: the live active set;
 * - a past day with a record: exactly that day's set, so editing yesterday
 *   shows yesterday's questions even if the bank has changed since;
 * - a past day without a record: today's active set plus anything already
 *   answered that day (backfilling, or data from before day records).
 * Deleted questions are never shown (they can't be answered any more).
 */
export function selectQuestionsForDate(input: {
  isToday: boolean;
  categories: readonly Category[];
  questions: readonly Question[];
  dayRecord?: DayRecord;
  responses: readonly Pick<DailyResponse, "questionId" | "categoryId" | "categoryName">[];
}): ChecklistForDate {
  const { isToday, categories, questions, dayRecord, responses } = input;
  const byId = new Map(questions.map((q) => [q.id, q]));

  let ids: string[];
  if (!isToday && dayRecord) {
    ids = dayRecord.questionIds;
  } else {
    ids = selectActiveQuestions(categories, questions).map((q) => q.id);
    if (!isToday) ids = [...new Set([...ids, ...responses.map((r) => r.questionId)])];
  }

  const shown = ids
    .map((id) => byId.get(id))
    .filter((q): q is Question => q !== undefined && q.deletedAt === null);

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const snapshotName = new Map(responses.map((r) => [r.categoryId, r.categoryName]));
  const groups = new Map<string, ChecklistGroup>();
  for (const question of shown) {
    const group = groups.get(question.categoryId) ?? {
      category: {
        id: question.categoryId,
        name:
          categoryById.get(question.categoryId)?.name ??
          snapshotName.get(question.categoryId) ??
          "Other",
      },
      questions: [],
    };
    group.questions.push(question);
    groups.set(question.categoryId, group);
  }

  const rank = (categoryId: string) => categoryById.get(categoryId)?.order ?? Number.MAX_SAFE_INTEGER;
  const ordered = [...groups.values()]
    .sort((a, b) => rank(a.category.id) - rank(b.category.id))
    .map((group) => ({ ...group, questions: group.questions.sort((a, b) => a.order - b.order) }));

  return {
    groups: ordered,
    questionIds: ordered.flatMap((g) => g.questions.map((q) => q.id)),
  };
}
