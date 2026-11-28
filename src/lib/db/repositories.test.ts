import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarizeDay } from "@/lib/scoring";
import { db } from "./index";
import { addCategory, deleteCategory, getCategories, moveCategory, setCategoryArchived } from "./categories";
import { getDayRecord } from "./days";
import { addQuestion, deleteQuestion, getActiveChecklist, getQuestionBank, moveQuestion, updateQuestion } from "./questions";
import type { Reflection } from "@/types";
import { REFLECTION_PROMPTS } from "@/lib/reflection-prompts";
import {
  REFLECTION_FIELDS,
  emptyReflectionFields,
  getReflection,
  hasReflectionContent,
  saveReflection,
} from "./reflections";
import { getChecklistForDate } from "./checklist";
import { getFirstRecordedDate } from "./history";
import { clearAnswer, getResponsesForDate, recordAnswer } from "./responses";
import { getLogicalToday, getSettings, markExported, updateSettings } from "./settings";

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

  it("clearAnswer returns a question to unanswered without touching the day's set", async () => {
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    await clearAnswer(TODAY, "deen-salah-01");
    expect(await getResponsesForDate(TODAY)).toHaveLength(0);
    expect((await getDayRecord(TODAY))?.questionIds).toHaveLength(28);
    await expect(clearAnswer("not-a-date", "deen-salah-01")).rejects.toThrow(RangeError);
  });

  it("getChecklistForDate shows yesterday's own questions after the bank changes", async () => {
    vi.setSystemTime(new Date(2026, 10, 27, 22, 0));
    await recordAnswer("2026-11-27", "deen-salah-01", "yes");
    vi.setSystemTime(NIGHT);
    await updateQuestion("deen-salah-01", { active: false });
    await updateQuestion("deen-salah-04", { active: true });

    const yesterday = await getChecklistForDate("2026-11-27");
    expect(yesterday.isToday).toBe(false);
    expect(yesterday.questionIds).toContain("deen-salah-01");
    expect(yesterday.questionIds).not.toContain("deen-salah-04");

    const today = await getChecklistForDate(TODAY);
    expect(today.isToday).toBe(true);
    expect(today.questionIds).not.toContain("deen-salah-01");
    expect(today.questionIds).toContain("deen-salah-04");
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

  it("deleting a question frees past days where it was never answered", async () => {
    vi.setSystemTime(new Date(2026, 10, 26, 22, 0));
    await recordAnswer("2026-11-26", "deen-salah-01", "yes"); // 02 left unanswered
    vi.setSystemTime(new Date(2026, 10, 27, 22, 0));
    await recordAnswer("2026-11-27", "deen-salah-02", "no"); // 02 answered here
    vi.setSystemTime(NIGHT);

    await deleteQuestion("deen-salah-02");
    expect((await getDayRecord("2026-11-26"))?.questionIds).not.toContain("deen-salah-02");
    expect((await getDayRecord("2026-11-27"))?.questionIds).toContain("deen-salah-02");
  });

  it("finds the first recorded day across answers and reflections", async () => {
    expect(await getFirstRecordedDate()).toBeNull();
    await recordAnswer(TODAY, "deen-salah-01", "yes");
    await saveReflection("2026-11-20", { ...emptyReflectionFields(), gratitude: "x" });
    expect(await getFirstRecordedDate()).toBe("2026-11-20");
  });

  it("reorders categories and questions, ignoring moves past the ends", async () => {
    await moveCategory("haya-character", -1);
    await moveCategory("deen-salah", -1); // deen is now 2nd → back to 1st
    await moveCategory("deen-salah", -1); // no-op at the top
    const order = (await getCategories()).map((c) => c.id);
    expect(order.slice(0, 2)).toEqual(["deen-salah", "haya-character"]);
    expect((await getCategories()).map((c) => c.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);

    await moveQuestion("deen-salah-02", -1);
    await moveQuestion("deen-salah-01", 1); // was moved to 2nd → now 3rd
    const deen = (await getQuestionBank()).questions
      .filter((q) => q.categoryId === "deen-salah")
      .sort((a, b) => a.order - b.order)
      .map((q) => q.id);
    expect(deen.slice(0, 3)).toEqual(["deen-salah-02", "deen-salah-03", "deen-salah-01"]);
    await moveQuestion("deen-salah-02", -1); // no-op at the top
    expect((await db.questions.get("deen-salah-02"))?.order).toBe(1);
  });

  it("moving a question to another category puts it last there", async () => {
    await updateQuestion("deen-salah-01", { categoryId: "health" });
    expect(await db.questions.get("deen-salah-01")).toMatchObject({ categoryId: "health", order: 9 });
    await expect(updateQuestion("deen-salah-01", { categoryId: "nope" })).rejects.toThrow(/Category not found/);
  });

  it("deletes only empty categories", async () => {
    await expect(deleteCategory("health")).rejects.toThrow(/still has 8 questions/);
    const empty = await addCategory("Empty");
    await deleteCategory(empty.id);
    expect(await db.categories.get(empty.id)).toBeUndefined();

    // Soft-deleted questions don't block deletion.
    const temp = await addCategory("Temp");
    const q = await addQuestion(temp.id, "Temporary?");
    await deleteQuestion(q.id);
    await deleteCategory(temp.id);
    expect(await db.categories.get(temp.id)).toBeUndefined();
  });

  it("records the last export and validates week start", async () => {
    expect((await getSettings()).lastExportedAt).toBeNull();
    await markExported(1234);
    expect((await getSettings()).lastExportedAt).toBe(1234);
    await expect(updateSettings({ weekStartsOn: 9 as never })).rejects.toThrow(RangeError);
    await updateSettings({ weekStartsOn: 0 });
    expect((await getSettings()).weekStartsOn).toBe(0);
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
    const fields = { ...emptyReflectionFields(), achievement: "Prayed Fajr" };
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

  it("reads older rows without the newer fields as empty strings", async () => {
    // A row as stored before `stopDoing`, `hurtOthers`, … existed.
    await db.reflections.put({
      date: TODAY,
      achievement: "Old entry",
      failure: "",
      triggers: "",
      lessons: "",
      gratitude: "",
      tomorrowGoal: "Goal",
      createdAt: null,
      updatedAt: null,
    } as unknown as Reflection);
    const reflection = await getReflection(TODAY);
    expect(reflection).toMatchObject({ achievement: "Old entry", tomorrowGoal: "Goal", stopDoing: "", hurtOthers: "" });
  });

  it("the prompt list covers every reflection field exactly once", () => {
    const keys = REFLECTION_PROMPTS.map((p) => p.key);
    expect([...keys].sort()).toEqual([...REFLECTION_FIELDS].sort());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("whitespace-only reflections count as empty", () => {
    expect(hasReflectionContent({ achievement: "  \n " })).toBe(false);
    expect(hasReflectionContent(undefined)).toBe(false);
    expect(hasReflectionContent({ gratitude: "Family" })).toBe(true);
  });
});
