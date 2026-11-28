import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarizeDay } from "@/lib/scoring";
import { db } from "./index";
import { addCategory, setCategoryArchived } from "./categories";
import { getDayRecord } from "./days";
import { addQuestion, deleteQuestion, getActiveChecklist, getQuestionBank, updateQuestion } from "./questions";
import { getReflection, hasReflectionContent, saveReflection } from "./reflections";
import { getResponsesForDate, recordAnswer } from "./responses";
import { getLogicalToday, getSettings, updateSettings } from "./settings";

/** Saturday 28 Nov 2026, 10 PM local. */
const NIGHT = new Date(2026, 10, 28, 22, 0);
const TODAY = "2026-11-28";

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NIGHT);
  await db.delete();
  await db.open();
});

afterEach(() => {
  vi.useRealTimers();
});

async function activeIds() {
  return (await getActiveChecklist()).questions.map((q) => q.id);
}

describe("fresh database", () => {
  it("seeds the question bank with 28 active questions", async () => {
    const bank = await getQuestionBank();
    expect(bank.categories).toHaveLength(8);
    expect(bank.questions).toHaveLength(76);
    expect(await activeIds()).toHaveLength(28);
  });

  it("creates default settings: 4 AM day start, Monday weeks", async () => {
    const settings = await getSettings();
    expect(settings).toMatchObject({ dayStartHour: 4, weekStartsOn: 1, questionBankVersion: 1 });
  });

  it("returns active questions in category order then question order", async () => {
    const ids = await activeIds();
    expect(ids[0]).toBe("deen-salah-01");
    expect(ids.at(-1)).toBe("honesty-accountability-04");
  });
});

describe("settings & logical today", () => {
  it("treats 12:30 AM as the previous day", async () => {
    vi.setSystemTime(new Date(2026, 10, 29, 0, 30));
    expect(await getLogicalToday()).toBe(TODAY);
  });

  it("validates the day start hour", async () => {
    await expect(updateSettings({ dayStartHour: 24 })).rejects.toThrow(RangeError);
    await updateSettings({ dayStartHour: 3 });
    expect((await getSettings()).dayStartHour).toBe(3);
  });
});

describe("recordAnswer", () => {
  it("stores one answer per question per day and updates it in place", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    await recordAnswer(TODAY, "deen-salah-01", "no");
    const responses = await getResponsesForDate(TODAY);
    expect(responses).toHaveLength(1);
    expect(responses[0]).toMatchObject({ id: `${TODAY}_deen-salah-01`, status: "no" });
  });

  it("records the expected question set for the day", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    const record = await getDayRecord(TODAY);
    expect(record?.questionIds).toHaveLength(28);
  });

  it("saves an answer at 12:30 AM to the previous day", async () => {
    vi.setSystemTime(new Date(2026, 10, 29, 0, 30));
    const today = await getLogicalToday();
    await recordAnswer(today, "deen-salah-01", "yes");
    expect(await getResponsesForDate(TODAY)).toHaveLength(1);
  });

  it("rejects future dates, invalid dates and deleted questions", async () => {
    await expect(recordAnswer("2026-11-29", "deen-salah-01", "yes")).rejects.toThrow(/future/);
    await expect(recordAnswer("2026-02-30", "deen-salah-01", "yes")).rejects.toThrow(RangeError);
    await deleteQuestion("deen-salah-01");
    await expect(recordAnswer(TODAY, "deen-salah-01", "yes")).rejects.toThrow(/no longer exists/);
  });

  it("keeps the original snapshot when the question is edited later", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    await updateQuestion("deen-salah-01", { text: "Edited text", goodAnswer: "no" });
    await recordAnswer(TODAY, "deen-salah-01", "no");
    const [stored] = await getResponsesForDate(TODAY);
    expect(stored.questionText).toBe("Did I perform all five obligatory prayers today?");
    expect(stored.goodAnswer).toBe("yes");
  });

  it("does not rewrite a past day's expected set when questions change", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    vi.setSystemTime(new Date(2026, 10, 29, 22, 0)); // next day
    await updateQuestion("deen-salah-04", { active: true });
    await recordAnswer(TODAY, "deen-salah-02", "yes"); // backfill yesterday
    const record = await getDayRecord(TODAY);
    expect(record?.questionIds).toHaveLength(28);
    expect(record?.questionIds).not.toContain("deen-salah-04");
  });
});

describe("question bank changes", () => {
  it("archiving a category removes its questions from today's count (bug fix)", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    await setCategoryArchived("health", true);

    const ids = await activeIds();
    expect(ids).toHaveLength(25);
    expect((await getDayRecord(TODAY))?.questionIds).toHaveLength(25);

    // Answering everything active now reaches 100%.
    for (const id of ids) await recordAnswer(TODAY, id, "yes");
    const record = await getDayRecord(TODAY);
    const summary = summarizeDay(await getResponsesForDate(TODAY), record?.questionIds ?? null);
    expect(summary.isComplete).toBe(true);
  });

  it("inactive questions stay in the bank and can be reactivated", async () => {
    await updateQuestion("deen-salah-01", { active: false });
    expect(await activeIds()).not.toContain("deen-salah-01");
    expect((await getQuestionBank()).questions.map((q) => q.id)).toContain("deen-salah-01");
    await updateQuestion("deen-salah-01", { active: true });
    expect(await activeIds()).toContain("deen-salah-01");
  });

  it("deleting a question is a soft delete that preserves history", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    await deleteQuestion("deen-salah-01");
    expect((await getQuestionBank()).questions.map((q) => q.id)).not.toContain("deen-salah-01");
    expect(await db.questions.get("deen-salah-01")).toMatchObject({ deletedAt: expect.any(Number) });
    expect(await getResponsesForDate(TODAY)).toHaveLength(1);
  });

  it("adds categories and questions with validation and per-category order", async () => {
    await expect(addCategory("   ")).rejects.toThrow(/required/);
    const category = await addCategory("  Quran Study ");
    expect(category).toMatchObject({ name: "Quran Study", order: 9 });

    const q1 = await addQuestion(category.id, "Did I memorise a new ayah?");
    const q2 = await addQuestion(category.id, "Did I review old surahs?");
    expect([q1.order, q2.order]).toEqual([1, 2]);
    await expect(addQuestion("missing", "x")).rejects.toThrow(/Category not found/);
    await expect(addQuestion(category.id, "")).rejects.toThrow(/required/);
  });
});

describe("reflections", () => {
  it("upserts by date and keeps createdAt", async () => {
    const fields = { achievement: "Prayed Fajr", failure: "", triggers: "", lessons: "", gratitude: "", tomorrowGoal: "" };
    await saveReflection(TODAY, fields);
    const first = await getReflection(TODAY);
    vi.setSystemTime(new Date(2026, 10, 28, 23, 0));
    await saveReflection(TODAY, { ...fields, lessons: "Line 1\nLine 2" });

    expect(await db.reflections.count()).toBe(1);
    const second = await getReflection(TODAY);
    expect(second?.createdAt).toBe(first?.createdAt);
    expect(second?.updatedAt).toBeGreaterThan(first?.updatedAt ?? 0);
    expect(second?.lessons).toBe("Line 1\nLine 2");
  });

  it("whitespace-only reflections count as empty", () => {
    expect(hasReflectionContent({ achievement: "  \n " })).toBe(false);
    expect(hasReflectionContent(undefined)).toBe(false);
    expect(hasReflectionContent({ gratitude: "Family" })).toBe(true);
  });
});
