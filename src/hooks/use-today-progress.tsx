"use client";

import { createContext, useContext, type ReactNode } from "react";
import { summarizeDay, type DaySummary } from "@/lib/scoring";
import { getActiveChecklist } from "@/lib/db/questions";
import { getResponsesForDate } from "@/lib/db/responses";
import { useData } from "./use-data";
import { useLogicalToday } from "./use-logical-today";

const TodayProgressContext = createContext<{ summary: DaySummary | null } | null>(null);

/**
 * One query for today's checklist progress, shared by every navigation
 * element (the sidebar and the tab bar are both mounted; CSS hides one).
 */
export function TodayProgressProvider({ children }: { children: ReactNode }) {
  const today = useLogicalToday();
  const summary =
    useData(
      ["today-progress", today],
      async () => {
        const [{ questions }, responses] = await Promise.all([getActiveChecklist(), getResponsesForDate(today!)]);
        return summarizeDay(responses, questions.map((q) => q.id));
      },
      // Lives in the layout (outside page error boundaries): a failure just hides the badge.
      { enabled: today !== null, throwOnError: false }
    ) ?? null;
  return <TodayProgressContext.Provider value={{ summary }}>{children}</TodayProgressContext.Provider>;
}

/** Today's checklist summary for navigation badges; null while loading. */
export function useTodayProgress(): DaySummary | null {
  const context = useContext(TodayProgressContext);
  if (!context) throw new Error("useTodayProgress must be used inside <TodayProgressProvider>.");
  return context.summary;
}
