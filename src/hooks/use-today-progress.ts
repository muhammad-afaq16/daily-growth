"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { summarizeDay, type DaySummary } from "@/lib/scoring";
import { getActiveChecklist } from "@/lib/db/questions";
import { getResponsesForDate } from "@/lib/db/responses";
import { useLogicalToday } from "./use-logical-today";

/** Today's checklist summary for navigation badges; null while loading. */
export function useTodayProgress(): DaySummary | null {
  const today = useLogicalToday();
  return (
    useLiveQuery(async () => {
      if (!today) return null;
      const [{ questions }, responses] = await Promise.all([
        getActiveChecklist(),
        getResponsesForDate(today),
      ]);
      return summarizeDay(responses, questions.map((q) => q.id));
    }, [today]) ?? null
  );
}
