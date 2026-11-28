import type {
  AnswerStatus,
  AppSettings,
  Category,
  DailyResponse,
  DayRecord,
  GoodAnswer,
  Question,
  Reflection,
  ReflectionFields,
  Timestamp,
} from "@/types";
import { isDateKey, isWeekday } from "@/lib/dates";
import { db } from "./index";
import { responseId } from "./responses";
import { REFLECTION_FIELDS, hasReflectionContent, pickReflectionFields } from "@/lib/reflection-fields";
import { QUESTION_BANK_VERSION, buildQuestionBank, createDefaultSettings } from "./seed";

export const BACKUP_APP_ID = "my-daily-growth";
export const BACKUP_VERSION = 2;

export interface Backup {
  app: typeof BACKUP_APP_ID;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  categories: Category[];
  questions: Question[];
  responses: DailyResponse[];
  reflections: Reflection[];
  days: DayRecord[];
  settings: AppSettings | null;
}

export class BackupError extends Error {
  override name = "BackupError";
}

export async function createBackup(): Promise<Backup> {
  return db.transaction(
    "r",
    [db.categories, db.questions, db.responses, db.reflections, db.days, db.settings],
    async () => ({
      app: BACKUP_APP_ID,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      categories: await db.categories.toArray(),
      questions: await db.questions.toArray(),
      responses: await db.responses.toArray(),
      reflections: await db.reflections.toArray(),
      days: await db.days.toArray(),
      settings: (await db.settings.get("app")) ?? null,
    })
  );
}

/** Replaces all records with the backup. Keeps current settings if the backup has none. */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction(
    "rw",
    [db.categories, db.questions, db.responses, db.reflections, db.days, db.settings],
    async () => {
      await Promise.all([
        db.categories.clear(),
        db.questions.clear(),
        db.responses.clear(),
        db.reflections.clear(),
        db.days.clear(),
      ]);
      await db.categories.bulkAdd(backup.categories);
      await db.questions.bulkAdd(backup.questions);
      await db.responses.bulkAdd(backup.responses);
      await db.reflections.bulkAdd(backup.reflections);
      await db.days.bulkAdd(backup.days);
      if (backup.settings) await db.settings.put(backup.settings);
    }
  );
}

/** e.g. "my-daily-growth-backup-2026-11-28.json" (local date). */
export function backupFileName(date: string, kind: "backup" | "safety-copy" = "backup"): string {
  return `my-daily-growth-${kind}-${date}.json`;
}

export interface DataSummary {
  categories: number;
  questions: number;
  activeQuestions: number;
  answers: number;
  /** Distinct days with at least one answer. */
  answeredDays: number;
  reflections: number;
  firstDate: string | null;
  lastDate: string | null;
}

/** Human-checkable counts, shown before importing or replacing anything. */
export function summarizeBackup(backup: Pick<Backup, "categories" | "questions" | "responses" | "reflections">): DataSummary {
  const live = backup.questions.filter((q) => q.deletedAt === null);
  const dates = [
    ...backup.responses.map((r) => r.date),
    ...backup.reflections.filter((r) => hasReflectionContent(r)).map((r) => r.date),
  ].sort();
  return {
    categories: backup.categories.length,
    questions: live.length,
    activeQuestions: live.filter((q) => q.active).length,
    answers: backup.responses.length,
    answeredDays: new Set(backup.responses.map((r) => r.date)).size,
    reflections: backup.reflections.filter((r) => hasReflectionContent(r)).length,
    firstDate: dates[0] ?? null,
    lastDate: dates.at(-1) ?? null,
  };
}

/**
 * Same numbers as `summarizeBackup(await createBackup())`, but uses counts and
 * index keys instead of reading every answer (it re-runs on each change).
 */
export async function getDataSummary(): Promise<DataSummary> {
  return db.transaction("r", [db.categories, db.questions, db.responses, db.reflections], async () => {
    const [categories, questions, answers, answerDates, reflections] = await Promise.all([
      db.categories.count(),
      db.questions.toArray(),
      db.responses.count(),
      db.responses.orderBy("date").uniqueKeys(),
      db.reflections.toArray(),
    ]);
    const live = questions.filter((q) => q.deletedAt === null);
    const written = reflections.filter((r) => hasReflectionContent(r));
    const dates = [...answerDates.map(String), ...written.map((r) => r.date)].sort();
    return {
      categories,
      questions: live.length,
      activeQuestions: live.filter((q) => q.active).length,
      answers,
      answeredDays: answerDates.length,
      reflections: written.length,
      firstDate: dates[0] ?? null,
      lastDate: dates.at(-1) ?? null,
    };
  });
}

/**
 * Erases every record and starts fresh: the built-in question bank and
 * default settings are restored. The caller is responsible for offering a
 * safety backup first.
 */
export async function resetAllData(): Promise<void> {
  await db.transaction(
    "rw",
    [db.categories, db.questions, db.responses, db.reflections, db.days, db.settings],
    async () => {
      const now = Date.now();
      await Promise.all([
        db.categories.clear(),
        db.questions.clear(),
        db.responses.clear(),
        db.reflections.clear(),
        db.days.clear(),
        db.settings.clear(),
      ]);
      const { categories, questions } = buildQuestionBank(now);
      await db.categories.bulkAdd(categories);
      await db.questions.bulkAdd(questions);
      await db.settings.put(createDefaultSettings(now, QUESTION_BANK_VERSION));
    }
  );
}

// ---------------------------------------------------------------------------
// Parsing & validation. Accepts v2 backups and v1 ("SelfTrack") backups.
// ---------------------------------------------------------------------------

type RawRecord = Record<string, unknown>;

function isRecord(value: unknown): value is RawRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

class Reader {
  constructor(
    private readonly raw: RawRecord,
    private readonly label: string
  ) {}

  private fail(field: string): never {
    throw new BackupError(`${this.label}: "${field}" is missing or invalid.`);
  }

  string(field: string, { allowEmpty = false } = {}): string {
    const value = this.raw[field];
    if (typeof value !== "string" || (!allowEmpty && value.trim() === "")) this.fail(field);
    return value;
  }

  optionalString(field: string): string {
    const value = this.raw[field];
    if (value === undefined || value === null) return "";
    if (typeof value !== "string") this.fail(field);
    return value;
  }

  number(field: string): number {
    const value = this.raw[field];
    if (typeof value !== "number" || !Number.isFinite(value)) this.fail(field);
    return value;
  }

  boolean(field: string): boolean {
    const value = this.raw[field];
    if (typeof value !== "boolean") this.fail(field);
    return value;
  }

  dateKey(field: string): string {
    const value = this.raw[field];
    if (!isDateKey(value)) this.fail(field);
    return value;
  }

  oneOf<T extends string>(field: string, options: readonly T[]): T {
    const value = this.raw[field];
    if (typeof value !== "string" || !options.includes(value as T)) this.fail(field);
    return value as T;
  }

  /** Missing (older backups) → fallback; present but wrong type → error. */
  timestamp<F extends Timestamp | null>(field: string, fallback: F): Timestamp | F {
    const value = this.raw[field];
    if (value === undefined || value === null) return fallback;
    if (typeof value !== "number" || !Number.isFinite(value)) this.fail(field);
    return value;
  }

  stringArray(field: string): string[] {
    const value = this.raw[field];
    if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) this.fail(field);
    return value;
  }
}

function readList<T>(
  container: RawRecord,
  key: string,
  entity: string,
  parse: (reader: Reader) => T
): T[] {
  const list = container[key];
  if (!Array.isArray(list)) throw new BackupError(`Backup is missing the "${key}" list.`);
  return list.map((item, index) => {
    const label = `${entity} #${index + 1}`;
    if (!isRecord(item)) throw new BackupError(`${label} is not an object.`);
    return parse(new Reader(item, label));
  });
}

const GOOD_ANSWERS: readonly GoodAnswer[] = ["yes", "no"];
const STATUSES: readonly AnswerStatus[] = ["yes", "no", "na"];

function parseCategory(r: Reader, now: Timestamp): Category {
  return {
    id: r.string("id"),
    name: r.string("name"),
    order: r.number("order"),
    archived: r.boolean("archived"),
    createdAt: r.timestamp("createdAt", now),
    updatedAt: r.timestamp("updatedAt", now),
  };
}

function parseQuestion(r: Reader, now: Timestamp): Question {
  return {
    id: r.string("id"),
    categoryId: r.string("categoryId"),
    text: r.string("text"),
    goodAnswer: r.oneOf("goodAnswer", GOOD_ANSWERS),
    active: r.boolean("active"),
    order: r.number("order"),
    deletedAt: r.timestamp("deletedAt", null),
    createdAt: r.timestamp("createdAt", now),
    updatedAt: r.timestamp("updatedAt", now),
  };
}

function parseResponse(r: Reader): DailyResponse {
  const date = r.dateKey("date");
  const questionId = r.string("questionId");
  return {
    id: responseId(date, questionId), // normalised: guarantees one per day
    date,
    questionId,
    questionText: r.string("questionText"),
    categoryId: r.string("categoryId", { allowEmpty: true }),
    categoryName: r.string("categoryName", { allowEmpty: true }),
    goodAnswer: r.oneOf("goodAnswer", GOOD_ANSWERS),
    status: r.oneOf("status", STATUSES),
    answeredAt: r.timestamp("answeredAt", null),
  };
}

function parseReflection(r: Reader): Reflection {
  const text: Partial<ReflectionFields> = {};
  for (const field of REFLECTION_FIELDS) text[field] = r.optionalString(field);
  return {
    date: r.dateKey("date"),
    ...pickReflectionFields(text),
    createdAt: r.timestamp("createdAt", null),
    updatedAt: r.timestamp("updatedAt", null),
  };
}

function parseDay(r: Reader, now: Timestamp): DayRecord {
  return {
    date: r.dateKey("date"),
    questionIds: r.stringArray("questionIds"),
    createdAt: r.timestamp("createdAt", now),
    updatedAt: r.timestamp("updatedAt", now),
  };
}

function parseSettings(raw: unknown, now: Timestamp): AppSettings | null {
  if (raw === null || raw === undefined) return null;
  if (!isRecord(raw)) throw new BackupError("Settings: not an object.");
  const r = new Reader(raw, "Settings");
  const dayStartHour = r.number("dayStartHour");
  const weekStartsOn = r.number("weekStartsOn");
  if (!Number.isInteger(dayStartHour) || dayStartHour < 0 || dayStartHour > 23) {
    throw new BackupError('Settings: "dayStartHour" must be 0–23.');
  }
  if (!isWeekday(weekStartsOn)) {
    throw new BackupError('Settings: "weekStartsOn" must be 0–6.');
  }
  return {
    key: "app",
    dayStartHour,
    weekStartsOn,
    questionBankVersion: r.timestamp("questionBankVersion", null),
    lastExportedAt: r.timestamp("lastExportedAt", null),
    createdAt: r.timestamp("createdAt", now),
    updatedAt: r.timestamp("updatedAt", now),
  };
}

/** Later entries win when two share a key (matches what bulkPut would do). */
function dedupe<T>(items: T[], keyOf: (item: T) => string): T[] {
  return [...new Map(items.map((item) => [keyOf(item), item])).values()];
}

export function parseBackup(input: unknown, now: Timestamp = Date.now()): Backup {
  if (!isRecord(input)) throw new BackupError("This file is not a backup.");

  const isV2 = input.app === BACKUP_APP_ID && input.version === BACKUP_VERSION;
  const isV1 = input.version === 1 && Array.isArray(input.journals);
  if (!isV1 && !isV2) {
    throw new BackupError("This file is not a My Daily Growth backup, or its version is not supported.");
  }

  return {
    app: BACKUP_APP_ID,
    version: BACKUP_VERSION,
    exportedAt: typeof input.exportedAt === "string" ? input.exportedAt : new Date(now).toISOString(),
    categories: dedupe(readList(input, "categories", "Category", (r) => parseCategory(r, now)), (c) => c.id),
    questions: dedupe(readList(input, "questions", "Question", (r) => parseQuestion(r, now)), (q) => q.id),
    responses: dedupe(readList(input, "responses", "Answer", parseResponse), (a) => a.id),
    reflections: dedupe(
      readList(input, isV2 ? "reflections" : "journals", "Reflection", parseReflection),
      (j) => j.date
    ),
    days: isV2 ? dedupe(readList(input, "days", "Day", (r) => parseDay(r, now)), (d) => d.date) : [],
    settings: isV2 ? parseSettings(input.settings, now) : null,
  };
}
