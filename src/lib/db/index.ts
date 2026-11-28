import Dexie, { type EntityTable, type Transaction } from "dexie";
import type {
  AppSettings,
  Category,
  DailyResponse,
  DayRecord,
  GoodAnswer,
  Question,
  Reflection,
  Timestamp,
} from "@/types";
import {
  QUESTION_BANK_VERSION,
  buildQuestionBank,
  createDefaultSettings,
} from "./seed";

/** Kept as "selftrack" so existing browser data is not orphaned by a rename. */
export const DB_NAME = "selftrack";

export type AppDatabase = Dexie & {
  categories: EntityTable<Category, "id">;
  questions: EntityTable<Question, "id">;
  responses: EntityTable<DailyResponse, "id">;
  reflections: EntityTable<Reflection, "date">;
  days: EntityTable<DayRecord, "date">;
  settings: EntityTable<AppSettings, "key">;
};

// ---- Shapes stored by schema v1 (only used by the migration) ----
interface V1Category {
  id: string;
  name: string;
  icon?: string;
  order: number;
  archived: boolean;
}
interface V1Question {
  id: string;
  categoryId: string;
  text: string;
  goodAnswer: GoodAnswer;
  active: boolean;
  order: number;
}
interface V1Journal {
  id: string;
  date: string;
  achievement?: string;
  failure?: string;
  triggers?: string;
  lessons?: string;
  gratitude?: string;
  tomorrowGoal?: string;
}

async function seedQuestionBank(tx: Transaction, now: Timestamp) {
  const { categories, questions } = buildQuestionBank(now);
  await tx.table<Category, string>("categories").bulkAdd(categories);
  await tx.table<Question, string>("questions").bulkAdd(questions);
}

/**
 * v1 → v2:
 * - timestamps + soft delete on categories/questions, drop unused `icon`
 * - `answeredAt` on responses (null = unknown)
 * - journals (random id) → reflections (keyed by date, so two tabs can't
 *   create conflicting rows)
 * - new `days` and `settings` tables
 * - seed the question bank only if the user has no questions of their own
 */
async function migrateToV2(tx: Transaction) {
  const now = Date.now();

  await tx
    .table<V1Category & Partial<Category>, string>("categories")
    .toCollection()
    .modify((category) => {
      delete category.icon;
      category.createdAt ??= now;
      category.updatedAt ??= now;
    });

  await tx
    .table<V1Question & Partial<Question>, string>("questions")
    .toCollection()
    .modify((question) => {
      question.deletedAt ??= null;
      question.createdAt ??= now;
      question.updatedAt ??= now;
    });

  await tx
    .table<Omit<DailyResponse, "answeredAt"> & Partial<DailyResponse>, string>("responses")
    .toCollection()
    .modify((response) => {
      response.answeredAt ??= null;
    });

  const journals = await tx.table<V1Journal, string>("journals").toArray();
  await tx.table<Reflection, string>("reflections").bulkPut(
    journals.map((journal) => ({
      date: journal.date,
      achievement: journal.achievement ?? "",
      failure: journal.failure ?? "",
      triggers: journal.triggers ?? "",
      lessons: journal.lessons ?? "",
      gratitude: journal.gratitude ?? "",
      tomorrowGoal: journal.tomorrowGoal ?? "",
      createdAt: null,
      updatedAt: null,
    }))
  );

  const isEmpty =
    (await tx.table("categories").count()) === 0 &&
    (await tx.table("questions").count()) === 0;
  if (isEmpty) await seedQuestionBank(tx, now);

  await tx
    .table<AppSettings, string>("settings")
    .put(createDefaultSettings(now, isEmpty ? QUESTION_BANK_VERSION : null));
}

export function createDatabase(name: string = DB_NAME): AppDatabase {
  const database = new Dexie(name) as AppDatabase;

  database.version(1).stores({
    categories: "id, order",
    questions: "id, categoryId, order",
    responses: "id, &[date+questionId], date, questionId",
    journals: "id, &date",
  });

  database
    .version(2)
    .stores({
      categories: "id, order",
      questions: "id, categoryId, order",
      responses: "id, &[date+questionId], date, questionId",
      journals: null, // replaced by `reflections`; still readable during upgrade
      reflections: "date",
      days: "date",
      settings: "key",
    })
    .upgrade(migrateToV2);

  // Runs only when the database is created for the first time.
  database.on("populate", async (tx) => {
    const now = Date.now();
    await seedQuestionBank(tx, now);
    await tx
      .table<AppSettings, string>("settings")
      .put(createDefaultSettings(now, QUESTION_BANK_VERSION));
  });

  return database;
}

export const db = createDatabase();
