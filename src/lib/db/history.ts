import type { DateKey } from "@/types";
import { db } from "./index";

/**
 * The earliest day with any answer or reflection, or null for a new user.
 * Used to tell "no record" apart from "before you started tracking".
 * Both lookups are single index reads.
 */
export async function getFirstRecordedDate(): Promise<DateKey | null> {
  const [firstResponse, firstReflection] = await Promise.all([
    db.responses.orderBy("date").first(),
    db.reflections.orderBy(":id").first(),
  ]);
  const candidates = [firstResponse?.date, firstReflection?.date].filter(
    (date): date is DateKey => !!date
  );
  return candidates.length ? candidates.sort()[0] : null;
}
