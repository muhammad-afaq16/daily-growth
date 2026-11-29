import type { Category, GoodAnswer, Question } from "@/types";
import { selectActiveQuestions } from "@/lib/checklist";
import { getCategories } from "./categories";
import { questionFromRow, type QuestionRow } from "./rows";
import { getLogicalToday } from "./settings";
import { supabase, unwrap, unwrapList, write } from "./supabase";

export const MAX_QUESTION_LENGTH = 200;

function validateText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Question text is required.");
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    throw new Error(`Question must be ${MAX_QUESTION_LENGTH} characters or fewer.`);
  }
  return trimmed;
}

/**
 * Non-deleted questions (active or not), by order. Soft-deleted ones are
 * never needed by the UI: answers keep their own snapshot of the wording.
 */
export async function getLiveQuestions(): Promise<Question[]> {
  const rows = unwrapList<QuestionRow>(
    await supabase().from("questions").select("*").is("deleted_at", null).order("sort_order").order("id")
  );
  return rows.map(questionFromRow);
}

/** All categories plus every non-deleted question (active or not). */
export async function getQuestionBank(): Promise<{
  categories: Category[];
  questions: Question[];
}> {
  const [categories, questions] = await Promise.all([getCategories(), getLiveQuestions()]);
  return { categories, questions };
}

/** Non-archived categories and the questions asked on the checklist. */
export async function getActiveChecklist(): Promise<{
  categories: Category[];
  questions: Question[];
}> {
  const [categories, rows] = await Promise.all([
    getCategories(),
    supabase().from("questions").select("*").eq("active", true).is("deleted_at", null).then(unwrapList<QuestionRow>),
  ]);
  return {
    categories: categories.filter((c) => !c.archived),
    // Same rule as the database's active_question_ids(): one definition of "asked".
    questions: selectActiveQuestions(categories, rows.map(questionFromRow)),
  };
}

export function addQuestion(categoryId: string, text: string): Promise<Question> {
  const validText = validateText(text);
  return write(async () => {
    const row = unwrap<QuestionRow>(
      await supabase().rpc("add_question", { p_today: await getLogicalToday(), p_category_id: categoryId, p_text: validText })
    );
    return questionFromRow(row!);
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
  const text = patch.text === undefined ? null : validateText(patch.text);
  await write(async () => {
    unwrap(
      await supabase().rpc("update_question", {
        p_today: await getLogicalToday(),
        p_id: id,
        p_text: text,
        p_good_answer: patch.goodAnswer ?? null,
        p_active: patch.active ?? null,
        p_category_id: patch.categoryId ?? null,
      })
    );
  });
}

/** Moves a question one place up (-1) or down (+1) within its category. */
export async function moveQuestion(id: string, direction: -1 | 1): Promise<void> {
  await write(async () => {
    unwrap(await supabase().rpc("move_question", { p_today: await getLogicalToday(), p_id: id, p_direction: direction }));
  });
}

/**
 * Soft delete: the question disappears from the bank and checklist, but the
 * row stays so history and analytics can still resolve it.
 *
 * Past days where it was expected but never answered drop it from their
 * expected set — otherwise those days could never reach 100%. Days where it
 * *was* answered keep it, so their history is unchanged. (Done atomically by
 * the `delete_question` database function.)
 */
export async function deleteQuestion(id: string): Promise<void> {
  await write(async () => {
    unwrap(await supabase().rpc("delete_question", { p_today: await getLogicalToday(), p_id: id }));
  });
}
