import type { Category } from "@/types";
import { db } from "./index";
import { daySnapshotTables, syncTodaySnapshot } from "./days";

export const MAX_CATEGORY_NAME_LENGTH = 60;

function validateName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Category name is required.");
  if (trimmed.length > MAX_CATEGORY_NAME_LENGTH) {
    throw new Error(`Category name must be ${MAX_CATEGORY_NAME_LENGTH} characters or fewer.`);
  }
  return trimmed;
}

export function getCategories(): Promise<Category[]> {
  return db.categories.orderBy("order").toArray();
}

export async function addCategory(name: string): Promise<Category> {
  const validName = validateName(name);
  return db.transaction("rw", db.categories, async () => {
    const last = await db.categories.orderBy("order").last();
    const now = Date.now();
    const category: Category = {
      id: crypto.randomUUID(),
      name: validName,
      order: (last?.order ?? 0) + 1,
      archived: false,
      createdAt: now,
      updatedAt: now,
    };
    await db.categories.add(category);
    return category;
  });
}

/** Past answers keep the name they were recorded with. */
export async function renameCategory(id: string, name: string): Promise<void> {
  await db.categories.update(id, { name: validateName(name), updatedAt: Date.now() });
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<void> {
  await db.transaction("rw", daySnapshotTables(), async () => {
    await db.categories.update(id, { archived, updatedAt: Date.now() });
    await syncTodaySnapshot();
  });
}

/** Moves a category one place up (-1) or down (+1); renumbers orders 1..n. */
export async function moveCategory(id: string, direction: -1 | 1): Promise<void> {
  await db.transaction("rw", daySnapshotTables(), async () => {
    const all = await db.categories.orderBy("order").toArray();
    const from = all.findIndex((c) => c.id === id);
    const to = from + direction;
    if (from === -1 || to < 0 || to >= all.length) return;
    [all[from], all[to]] = [all[to], all[from]];
    const now = Date.now();
    await db.categories.bulkPut(
      all.map((c, i) => (c.order === i + 1 ? c : { ...c, order: i + 1, updatedAt: now }))
    );
    await syncTodaySnapshot();
  });
}

/**
 * Deletes an empty category. Categories that still hold questions must be
 * emptied (move or delete the questions) or archived instead, so nothing in
 * the question bank is orphaned. History is unaffected: past answers keep a
 * copy of the category name.
 */
export async function deleteCategory(id: string): Promise<void> {
  await db.transaction("rw", [db.categories, db.questions], async () => {
    const remaining = await db.questions
      .where("categoryId")
      .equals(id)
      .filter((q) => q.deletedAt === null)
      .count();
    if (remaining > 0) {
      throw new Error(
        `This category still has ${remaining} question${remaining === 1 ? "" : "s"}. Move or delete them first, or archive the category instead.`
      );
    }
    await db.categories.delete(id);
  });
}
