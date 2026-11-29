import type { Category } from "@/types";
import { categoryFromRow, type CategoryRow } from "./rows";
import { getLogicalToday } from "./settings";
import { supabase, unwrap, unwrapList, write } from "./supabase";

export const MAX_CATEGORY_NAME_LENGTH = 60;

function validateName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Category name is required.");
  if (trimmed.length > MAX_CATEGORY_NAME_LENGTH) {
    throw new Error(`Category name must be ${MAX_CATEGORY_NAME_LENGTH} characters or fewer.`);
  }
  return trimmed;
}

/** Every category (archived included), in order. */
export async function getCategories(): Promise<Category[]> {
  const rows = unwrapList<CategoryRow>(
    await supabase().from("categories").select("*").order("sort_order").order("id")
  );
  return rows.map(categoryFromRow);
}

export function addCategory(name: string): Promise<Category> {
  const validName = validateName(name);
  return write(async () => {
    const last = unwrap<{ sort_order: number }>(
      await supabase()
        .from("categories")
        .select("sort_order")
        .order("sort_order", { ascending: false })
        .limit(1)
        .maybeSingle()
    );
    const row = unwrap<CategoryRow>(
      await supabase()
        .from("categories")
        .insert({ id: crypto.randomUUID(), name: validName, sort_order: (last?.sort_order ?? 0) + 1 })
        .select("*")
        .single()
    );
    return categoryFromRow(row!);
  });
}

/** Past answers keep the name they were recorded with. */
export async function renameCategory(id: string, name: string): Promise<void> {
  const validName = validateName(name);
  await write(async () => {
    const updated = unwrapList(await supabase().from("categories").update({ name: validName }).eq("id", id).select("id"));
    if (updated.length === 0) throw new Error("Category not found.");
  });
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<void> {
  await write(async () => {
    unwrap(
      await supabase().rpc("set_category_archived", { p_today: await getLogicalToday(), p_id: id, p_archived: archived })
    );
  });
}

/** Moves a category one place up (-1) or down (+1); renumbers orders 1..n. */
export async function moveCategory(id: string, direction: -1 | 1): Promise<void> {
  await write(async () => {
    unwrap(await supabase().rpc("move_category", { p_today: await getLogicalToday(), p_id: id, p_direction: direction }));
  });
}

/**
 * Deletes an empty category. Categories that still hold questions must be
 * emptied (move or delete the questions) or archived instead, so nothing in
 * the question bank is orphaned. History is unaffected: past answers keep a
 * copy of the category name.
 */
export async function deleteCategory(id: string): Promise<void> {
  await write(async () => {
    unwrap(await supabase().rpc("delete_category", { p_id: id }));
  });
}
