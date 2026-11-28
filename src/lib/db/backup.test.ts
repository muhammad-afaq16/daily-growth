import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "./index";
import { BackupError, createBackup, getDataSummary, parseBackup, resetAllData, restoreBackup, summarizeBackup } from "./backup";
import { markExported } from "./settings";
import { recordAnswer } from "./responses";
import { saveReflection } from "./reflections";
import { emptyReflectionFields } from "./reflections";

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 22, 0));
  await db.delete();
  await db.open();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("backup round trip", () => {
  it("restores exactly what was exported", async () => {
    await recordAnswer("2026-11-28", "deen-salah-01", "yes");
    await saveReflection("2026-11-28", { ...emptyReflectionFields(), gratitude: "Health" });
    const backup = await createBackup();

    // Mess up the database, then restore.
    await db.responses.clear();
    await db.questions.update("deen-salah-02", { active: false });

    const parsed = parseBackup(JSON.parse(JSON.stringify(backup)));
    await restoreBackup(parsed);

    expect(await db.responses.count()).toBe(1);
    expect((await db.questions.get("deen-salah-02"))?.active).toBe(true);
    expect((await db.reflections.get("2026-11-28"))?.gratitude).toBe("Health");
    expect(await db.days.count()).toBe(1);
  });
});

describe("parseBackup", () => {
  const v1 = {
    version: 1,
    categories: [{ id: "c1", name: "Mine", icon: "folder", order: 1, archived: false }],
    questions: [{ id: "q1", categoryId: "c1", text: "Did I?", goodAnswer: "yes", active: true, order: 1 }],
    responses: [
      { id: "weird-id", date: "2026-11-27", questionId: "q1", questionText: "Did I?", categoryId: "c1", categoryName: "Mine", goodAnswer: "yes", status: "no" },
      { id: "dup", date: "2026-11-27", questionId: "q1", questionText: "Did I?", categoryId: "c1", categoryName: "Mine", goodAnswer: "yes", status: "yes" },
    ],
    journals: [{ id: "x", date: "2026-11-27", achievement: "Something" }],
  };

  it("upgrades a v1 (SelfTrack) backup", () => {
    const backup = parseBackup(v1, 5000);
    expect(backup.version).toBe(2);
    expect(backup.categories[0]).toEqual({ id: "c1", name: "Mine", order: 1, archived: false, createdAt: 5000, updatedAt: 5000 });
    expect(backup.questions[0].deletedAt).toBeNull();
    expect(backup.reflections[0]).toMatchObject({ date: "2026-11-27", achievement: "Something", failure: "" });
    expect(backup.settings).toBeNull();
  });

  it("normalises response ids so duplicates collapse to one per day", () => {
    const { responses } = parseBackup(v1);
    expect(responses).toHaveLength(1);
    expect(responses[0]).toMatchObject({ id: "2026-11-27_q1", status: "yes" });
  });

  it.each([
    ["not an object", "hello"],
    ["unknown format", { foo: 1 }],
    ["bad status", { ...v1, responses: [{ ...v1.responses[0], status: "maybe" }] }],
    ["bad date", { ...v1, responses: [{ ...v1.responses[0], date: "2026-02-30" }] }],
    ["missing list", { ...v1, questions: undefined }],
    ["wrong type", { ...v1, categories: [{ ...v1.categories[0], order: "1" }] }],
  ])("rejects %s with a readable error", (_label, input) => {
    expect(() => parseBackup(input)).toThrow(BackupError);
  });

  it("names the offending record", () => {
    const input = { ...v1, responses: [v1.responses[0], { ...v1.responses[0], status: "maybe" }] };
    expect(() => parseBackup(input)).toThrow('Answer #2: "status" is missing or invalid.');
  });
});

describe("summarizeBackup / resetAllData", () => {
  it("summarises what a backup contains", async () => {
    await recordAnswer("2026-11-27", "deen-salah-01", "yes");
    await recordAnswer("2026-11-28", "deen-salah-01", "no");
    await recordAnswer("2026-11-28", "deen-salah-02", "na");
    await saveReflection("2026-11-20", { ...emptyReflectionFields(), lessons: "Patience" });
    await saveReflection("2026-11-21", emptyReflectionFields()); // empty: not counted
    expect(summarizeBackup(await createBackup())).toEqual({
      categories: 8,
      questions: 76,
      activeQuestions: 28,
      answers: 3,
      answeredDays: 2,
      reflections: 1,
      firstDate: "2026-11-20",
      lastDate: "2026-11-28",
    });
  });

  it("keeps lastExportedAt through a backup round trip", async () => {
    await markExported(4242);
    const parsed = parseBackup(JSON.parse(JSON.stringify(await createBackup())));
    expect(parsed.settings?.lastExportedAt).toBe(4242);
  });

  it("reset erases everything and restores the question bank", async () => {
    await recordAnswer("2026-11-28", "deen-salah-01", "yes");
    await saveReflection("2026-11-28", { ...emptyReflectionFields(), gratitude: "x" });
    await resetAllData();
    expect(await db.responses.count()).toBe(0);
    expect(await db.reflections.count()).toBe(0);
    expect(await db.days.count()).toBe(0);
    expect(await db.questions.count()).toBe(76);
    expect((await db.settings.get("app"))?.dayStartHour).toBe(4);
  });
});

describe("getDataSummary", () => {
  it("matches the full-backup summary without reading every record", async () => {
    await recordAnswer("2026-11-26", "deen-salah-01", "yes");
    await recordAnswer("2026-11-28", "deen-salah-02", "no");
    await saveReflection("2026-11-25", { ...emptyReflectionFields(), lessons: "x" });
    await saveReflection("2026-11-27", emptyReflectionFields());
    expect(await getDataSummary()).toEqual(summarizeBackup(await createBackup()));
  });
});

describe("parseBackup settings", () => {
  const base = { app: "my-daily-growth", version: 2, categories: [], questions: [], responses: [], reflections: [], days: [] };
  const settings = { key: "app", dayStartHour: 4, weekStartsOn: 1, questionBankVersion: 1, createdAt: 1, updatedAt: 1 };

  it("accepts valid settings and ignores the retired theme field", () => {
    const parsed = parseBackup({ ...base, settings: { ...settings, theme: "dark" } });
    expect(parsed.settings).toMatchObject({ dayStartHour: 4, weekStartsOn: 1, lastExportedAt: null });
    expect(parsed.settings).not.toHaveProperty("theme");
  });

  it.each([
    ["dayStartHour", 24],
    ["dayStartHour", 2.5],
    ["weekStartsOn", 7],
    ["weekStartsOn", "1"],
  ])("rejects %s = %j", (field, value) => {
    expect(() => parseBackup({ ...base, settings: { ...settings, [field]: value } })).toThrow(BackupError);
  });
});
