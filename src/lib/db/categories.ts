import { db } from "./index";

export function getCategories() {
  return db.categories.orderBy("order").toArray();
}

export async function addCategory(name: string) {
  const last = await db.categories.orderBy("order").last();

  await db.categories.add({
    id: crypto.randomUUID(),
    name,
    icon: "folder",
    order: (last?.order ?? 0) + 1,
    archived: false,
  });
}
