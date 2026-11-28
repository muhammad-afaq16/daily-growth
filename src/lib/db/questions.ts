import type { Category, GoodAnswer, Question } from "@/types";
import { selectActiveQuestions } from "@/lib/checklist";
import { db } from "./index";
import { daySnapshotTables, syncTodaySnapshot } from "./days";
import { responseId } from "./responses";

export const MAX_QUESTION_LENGTH = 200;

function validateText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Question text is required.");
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    throw new Error(`Question must be ${MAX_QUESTION_LENGTH} characters or fewer.`);
  }
  return trimmed;
}

/** All categories plus every non-deleted question (active or not). */
export async function getQuestionBank(): Promise<{
  categories: Category[];
  questions: Question[];
}> {
  const [categories, questions] = await Promise.all([
    db.categories.orderBy("order").toArray(),
    db.questions.orderBy("order").toArray(),
  ]);
  return { categories, questions: questions.filter((q) => q.deletedAt === null) };
}

/** Non-archived categories and the questions asked on the checklist. */
export async function getActiveChecklist(): Promise<{
  categories: Category[];
  questions: Question[];
}> {
  const [categories, questions] = await Promise.all([
    db.categories.orderBy("order").toArray(),
    db.questions.toArray(),
  ]);
  return {
    categories: categories.filter((c) => !c.archived),
    questions: selectActiveQuestions(categories, questions),
  };
}

export async function addQuestion(categoryId: string, text: string): Promise<Question> {
  const validText = validateText(text);
  return db.transaction("rw", daySnapshotTables(), async () => {
    if (!(await db.categories.get(categoryId))) throw new Error("Category not found.");
    const siblings = await db.questions.where("categoryId").equals(categoryId).toArray();
    const now = Date.now();
    const question: Question = {
      id: crypto.randomUUID(),
      categoryId,
      text: validText,
      goodAnswer: "yes",
      active: true,
      order: Math.max(0, ...siblings.map((q) => q.order)) + 1,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.questions.add(question);
    await syncTodaySnapshot();
    return question;
  });
}

export interface QuestionPatch {
  text?: string;
  goodAnswer?: GoodAnswer;
  active?: boolean;
  categoryId?: string;
}

/**
 * Past answers keep their snapshot of text, category and good answer.
 * Moving to another category places the question at the end of it.
 */
export async function updateQuestion(id: string, patch: QuestionPatch): Promise<void> {
  const changes: Partial<Question> = { ...patch, updatedAt: Date.now() };
  if (patch.text !== undefined) changes.text = validateText(patch.text);
  await db.transaction("rw", daySnapshotTables(), async () => {
    const question = await db.questions.get(id);
    if (!question || question.deletedAt !== null) throw new Error("Question not found.");
    if (patch.categoryId !== undefined && patch.categoryId !== question.categoryId) {
      if (!(await db.categories.get(patch.categoryId))) throw new Error("Category not found.");
      const siblings = await db.questions.where("categoryId").equals(patch.categoryId).toArray();
      changes.order = Math.max(0, ...siblings.map((q) => q.order)) + 1;
    }
    await db.questions.update(id, changes);
    await syncTodaySnapshot();
  });
}

/** Moves a question one place up (-1) or down (+1) within its category. */
export async function moveQuestion(id: string, direction: -1 | 1): Promise<void> {
  await db.transaction("rw", daySnapshotTables(), async () => {
    const question = await db.questions.get(id);
    if (!question) return;
    const siblings = (await db.questions.where("categoryId").equals(question.categoryId).toArray())
      .filter((q) => q.deletedAt === null)
      .sort((a, b) => a.order - b.order);
    const from = siblings.findIndex((q) => q.id === id);
    const to = from + direction;
    if (from === -1 || to < 0 || to >= siblings.length) return;
    [siblings[from], siblings[to]] = [siblings[to], siblings[from]];
    const now = Date.now();
    await db.questions.bulkPut(
      siblings.map((q, i) => (q.order === i + 1 ? q : { ...q, order: i + 1, updatedAt: now }))
    );
    await syncTodaySnapshot();
  });
}

/**
 * Soft delete: the question disappears from the bank and checklist, but the
 * row stays so history and analytics can still resolve it.
 *
 * Past days where it was expected but never answered drop it from their
 * expected set — otherwise those days could never reach 100%. Days where it
 * *was* answered keep it, so their history is unchanged.
 */
export async function deleteQuestion(id: string): Promise<void> {
  await db.transaction("rw", [db.responses, ...daySnapshotTables()], async () => {
    const now = Date.now();
    await db.questions.update(id, { deletedAt: now, active: false, updatedAt: now });

    const affected = await db.days.filter((day) => day.questionIds.includes(id)).toArray();
    for (const day of affected) {
      const answered = await db.responses.get(responseId(day.date, id));
      if (!answered) {
        await db.days.update(day.date, {
          questionIds: day.questionIds.filter((questionId) => questionId !== id),
          updatedAt: now,
        });
      }
    }
    await syncTodaySnapshot();
  });
}
