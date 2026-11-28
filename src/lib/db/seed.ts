import type { AppSettings, Category, Question, Timestamp } from "@/types";
import { QUESTION_BANK, QUESTION_BANK_VERSION } from "./seed-data";

export const DEFAULT_DAY_START_HOUR = 4;

export function createDefaultSettings(
  now: Timestamp,
  questionBankVersion: number | null
): AppSettings {
  return {
    key: "app",
    dayStartHour: DEFAULT_DAY_START_HOUR,
    weekStartsOn: 1, // Monday
    questionBankVersion,
    lastExportedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

/** Pure: turns the static question bank into database rows. */
export function buildQuestionBank(now: Timestamp): {
  categories: Category[];
  questions: Question[];
} {
  const categories: Category[] = [];
  const questions: Question[] = [];

  QUESTION_BANK.forEach((category, categoryIndex) => {
    categories.push({
      id: category.id,
      name: category.name,
      order: categoryIndex + 1,
      archived: false,
      createdAt: now,
      updatedAt: now,
    });
    category.questions.forEach((question, questionIndex) => {
      questions.push({
        id: `${category.id}-${String(questionIndex + 1).padStart(2, "0")}`,
        categoryId: category.id,
        text: question.text,
        goodAnswer: "yes",
        active: question.active ?? false,
        order: questionIndex + 1,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    });
  });

  return { categories, questions };
}

export { QUESTION_BANK_VERSION };
