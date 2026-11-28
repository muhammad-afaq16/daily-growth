import Dexie, { type EntityTable } from "dexie";
import type { Category, Question, DailyResponse, DailyJournal } from "@/types";

export const db = new Dexie("selftrack") as Dexie & {
  categories: EntityTable<Category, "id">;
  questions: EntityTable<Question, "id">;
  responses: EntityTable<DailyResponse, "id">;
  journals: EntityTable<DailyJournal, "id">;
};

db.version(1).stores({
  categories: "id, order",
  questions: "id, categoryId, order",
  responses: "id, &[date+questionId], date, questionId",
  journals: "id, &date",
});
