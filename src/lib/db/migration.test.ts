import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabase, type AppDatabase } from "./index";

const V1_SCHEMA = {
  categories: "id, order",
  questions: "id, categoryId, order",
  responses: "id, &[date+questionId], date, questionId",
  journals: "id, &date",
};

const opened: AppDatabase[] = [];

afterEach(async () => {
  await Promise.all(opened.splice(0).map((database) => database.delete()));
});

async function createV1(seed?: (v1: Dexie) => Promise<void>): Promise<string> {
  const name = `migration-${crypto.randomUUID()}`;
  const v1 = new Dexie(name);
  v1.version(1).stores(V1_SCHEMA);
  await v1.open();
  if (seed) await seed(v1);
  v1.close();
  return name;
}

async function openV2(name: string): Promise<AppDatabase> {
  const database = createDatabase(name);
  opened.push(database);
  await database.open();
  return database;
}

describe("v1 → v2 migration", () => {
  it("seeds the question bank when the v1 database was empty", async () => {
    const database = await openV2(await createV1());
    expect(await database.categories.count()).toBe(8);
    expect(await database.questions.count()).toBe(76);
    expect((await database.settings.get("app"))?.questionBankVersion).toBe(1);
  });

  it("keeps existing user data, does not seed, and converts journals", async () => {
    const name = await createV1(async (v1) => {
      await v1.table("categories").add({ id: "c1", name: "Mine", icon: "folder", order: 1, archived: false });
      await v1.table("questions").add({ id: "q1", categoryId: "c1", text: "Did I?", goodAnswer: "yes", active: true, order: 1 });
      await v1.table("responses").add({
        id: "2026-11-27_q1",
        date: "2026-11-27",
        questionId: "q1",
        questionText: "Did I?",
        categoryId: "c1",
        categoryName: "Mine",
        goodAnswer: "yes",
        status: "yes",
      });
      await v1.table("journals").add({
        id: "random-uuid",
        date: "2026-11-27",
        achievement: "Line 1\nLine 2",
        failure: "",
        triggers: "",
        lessons: "",
        gratitude: "Family",
        tomorrowGoal: "",
      });
    });

    const database = await openV2(name);

    expect(await database.questions.count()).toBe(1); // not seeded over user data
    expect((await database.settings.get("app"))?.questionBankVersion).toBeNull();

    const category = await database.categories.get("c1");
    expect(category).not.toHaveProperty("icon");
    expect(category?.createdAt).toEqual(expect.any(Number));

    expect(await database.questions.get("q1")).toMatchObject({ deletedAt: null });
    expect(await database.responses.get("2026-11-27_q1")).toMatchObject({ status: "yes", answeredAt: null });

    expect(await database.reflections.get("2026-11-27")).toMatchObject({
      achievement: "Line 1\nLine 2",
      gratitude: "Family",
      createdAt: null,
    });
    expect(database.tables.map((t) => t.name)).not.toContain("journals");

    // Legacy days get no day record: their completion is honestly "unknown".
    expect(await database.days.count()).toBe(0);
  });
});
