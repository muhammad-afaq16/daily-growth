"use client";

import { format } from "date-fns";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { parseDateKey } from "@/lib/dates";

/**
 * "Saturday, 28 November" for the current logical day (4 AM rollover).
 * Renders a non-breaking space until known, so the layout doesn't jump.
 */
export function TodayLabel() {
  const today = useLogicalToday();
  return <>{today ? format(parseDateKey(today), "EEEE, d MMMM") : " "}</>;
}
