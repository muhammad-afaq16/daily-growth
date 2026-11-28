import type { Day } from "date-fns";

/**
 * A calendar day in the user's local time, formatted "yyyy-MM-dd".
 * Always the *logical* day: before `dayStartHour` (default 4 AM) it still
 * refers to the previous date. Create these only through `@/lib/dates`.
 */
export type DateKey = string;

/** Epoch milliseconds. */
export type Timestamp = number;

export type AnswerStatus = "yes" | "no" | "na";
export type GoodAnswer = "yes" | "no";

export interface Category {
  id: string;
  name: string;
  order: number;
  /** Archived categories (and their questions) are hidden from the checklist. */
  archived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Question {
  id: string;
  categoryId: string;
  text: string;
  /** Which answer counts as a success ("Did I avoid…?" → "yes"). */
  goodAnswer: GoodAnswer;
  /** Inactive questions stay in the question bank but are not asked. */
  active: boolean;
  /** Ordering within its category. */
  order: number;
  /** Soft delete: hidden everywhere, but past answers still reference it. */
  deletedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DailyResponse {
  /** Always `${date}_${questionId}`: one answer per question per day. */
  id: string;
  date: DateKey;
  questionId: string;
  // Snapshot of the question as it was answered, so editing or deleting the
  // question later never rewrites history.
  questionText: string;
  categoryId: string;
  categoryName: string;
  goodAnswer: GoodAnswer;
  status: AnswerStatus;
  /** `null` for answers recorded before schema v2. */
  answeredAt: Timestamp | null;
}

/**
 * Which questions were expected on a given day. Without this we could not
 * tell "unanswered" apart from "did not exist yet" when looking at history.
 * Days with no record (e.g. data from before v2) have unknown completion.
 */
export interface DayRecord {
  date: DateKey;
  questionIds: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Reflection prompts (see `@/lib/reflection-prompts`). Adding a field needs
 * no migration: missing fields are read as "" by the repository.
 */
export type ReflectionField =
  | "achievement"
  | "failure"
  | "disappointment"
  | "couldDoBetter"
  | "triggers"
  | "hurtOthers"
  | "lessons"
  | "gratitude"
  | "stopDoing"
  | "startDoing"
  | "tomorrowGoal";

export type ReflectionFields = Record<ReflectionField, string>;

/** One reflection per day; the date is the primary key. */
export interface Reflection extends ReflectionFields {
  date: DateKey;
  /** `null` for reflections written before schema v2. */
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/**
 * Single-row table, key is always "app". (The theme is a per-device
 * preference kept in localStorage — see `@/lib/theme`.)
 */
export interface AppSettings {
  key: "app";
  /** Hour (0–23) at which a new day begins. Before it, it's still "yesterday". */
  dayStartHour: number;
  weekStartsOn: Day;
  /** Version of the built-in question bank that was seeded, if any. */
  questionBankVersion: number | null;
  /** When a backup was last exported (to remind about backups). */
  lastExportedAt: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
