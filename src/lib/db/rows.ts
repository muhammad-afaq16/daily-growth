import type {
  AnswerStatus,
  AppSettings,
  Category,
  DailyResponse,
  DateKey,
  DayRecord,
  GoodAnswer,
  Question,
  Reflection,
  ReflectionField,
  Timestamp,
} from "@/types";
import { isWeekday } from "@/lib/dates";
import { REFLECTION_FIELDS } from "@/lib/reflection-fields";

/**
 * Converts between Supabase rows (snake_case, ISO timestamps, `date` columns
 * as "yyyy-MM-dd") and the app's types (camelCase, epoch-ms timestamps), so
 * the scoring, models and UI keep working on the same shapes as before.
 * `user_id` is never sent: it defaults to auth.uid() and RLS checks it.
 */

// ---- Timestamps -------------------------------------------------------------

const toTimestamp = (iso: string): Timestamp => Date.parse(iso);
const toTimestampOrNull = (iso: string | null): Timestamp | null => (iso === null ? null : Date.parse(iso));
const toIso = (ms: Timestamp): string => new Date(ms).toISOString();

// ---- Categories -------------------------------------------------------------

export interface CategoryRow {
  id: string;
  name: string;
  sort_order: number;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export function categoryFromRow(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    order: row.sort_order,
    archived: row.archived,
    createdAt: toTimestamp(row.created_at),
    updatedAt: toTimestamp(row.updated_at),
  };
}

export function categoryToRow(category: Category): CategoryRow {
  return {
    id: category.id,
    name: category.name,
    sort_order: category.order,
    archived: category.archived,
    created_at: toIso(category.createdAt),
    updated_at: toIso(category.updatedAt),
  };
}

// ---- Questions --------------------------------------------------------------

export interface QuestionRow {
  id: string;
  category_id: string;
  text: string;
  good_answer: GoodAnswer;
  active: boolean;
  sort_order: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export function questionFromRow(row: QuestionRow): Question {
  return {
    id: row.id,
    categoryId: row.category_id,
    text: row.text,
    goodAnswer: row.good_answer,
    active: row.active,
    order: row.sort_order,
    deletedAt: toTimestampOrNull(row.deleted_at),
    createdAt: toTimestamp(row.created_at),
    updatedAt: toTimestamp(row.updated_at),
  };
}

export function questionToRow(question: Question): QuestionRow {
  return {
    id: question.id,
    category_id: question.categoryId,
    text: question.text,
    good_answer: question.goodAnswer,
    active: question.active,
    sort_order: question.order,
    deleted_at: question.deletedAt === null ? null : toIso(question.deletedAt),
    created_at: toIso(question.createdAt),
    updated_at: toIso(question.updatedAt),
  };
}

// ---- Responses (answers) ----------------------------------------------------

/** Stable id for one answer per question per day (the table's key is date + question_id). */
export function responseId(date: DateKey, questionId: string): string {
  return `${date}_${questionId}`;
}

export interface ResponseRow {
  date: string;
  question_id: string;
  question_text: string;
  category_id: string;
  category_name: string;
  good_answer: GoodAnswer;
  status: AnswerStatus;
  answered_at: string | null;
}

export function responseFromRow(row: ResponseRow): DailyResponse {
  return {
    id: responseId(row.date, row.question_id),
    date: row.date,
    questionId: row.question_id,
    questionText: row.question_text,
    categoryId: row.category_id,
    categoryName: row.category_name,
    goodAnswer: row.good_answer,
    status: row.status,
    answeredAt: toTimestampOrNull(row.answered_at),
  };
}

// ---- Day records ------------------------------------------------------------

export interface DayRecordRow {
  date: string;
  question_ids: string[];
  created_at: string;
  updated_at: string;
}

export function dayRecordFromRow(row: DayRecordRow): DayRecord {
  return {
    date: row.date,
    questionIds: row.question_ids,
    createdAt: toTimestamp(row.created_at),
    updatedAt: toTimestamp(row.updated_at),
  };
}

// ---- Reflections ------------------------------------------------------------

/** "couldDoBetter" → "could_do_better". */
export function reflectionColumn(field: ReflectionField): string {
  return field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

export type ReflectionRow = Record<string, string | null> & {
  date: string;
  created_at: string | null;
  updated_at: string | null;
};

export function reflectionFromRow(row: ReflectionRow): Reflection {
  const reflection = {
    date: row.date,
    createdAt: toTimestampOrNull(row.created_at),
    updatedAt: toTimestampOrNull(row.updated_at),
  } as Reflection;
  for (const field of REFLECTION_FIELDS) reflection[field] = row[reflectionColumn(field)] ?? "";
  return reflection;
}

/** Only the text columns; timestamps are maintained by the database. */
export function reflectionFieldsToRow(fields: Record<ReflectionField, string>): Record<string, string> {
  return Object.fromEntries(REFLECTION_FIELDS.map((field) => [reflectionColumn(field), fields[field]]));
}

// ---- Settings ---------------------------------------------------------------

export interface SettingsRow {
  day_start_hour: number;
  week_starts_on: number;
  question_bank_version: number | null;
  created_at: string;
  updated_at: string;
}

export function settingsFromRow(row: SettingsRow): AppSettings {
  return {
    dayStartHour: row.day_start_hour,
    weekStartsOn: isWeekday(row.week_starts_on) ? row.week_starts_on : 1,
    questionBankVersion: row.question_bank_version,
    createdAt: toTimestamp(row.created_at),
    updatedAt: toTimestamp(row.updated_at),
  };
}
