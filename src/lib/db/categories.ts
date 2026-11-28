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
