"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { DateKey } from "@/types";
import { isDateKey } from "@/lib/dates";
import { useLogicalToday } from "./use-logical-today";

/**
 * The date a page is showing, from `?date=yyyy-MM-dd`. Only past days are
 * honoured; missing, invalid or future values mean today (and today is shown
 * without the parameter). `date`/`today` are null until the day is known.
 * Components using this must be rendered inside <Suspense>.
 */
export function useDateParam(): {
  date: DateKey | null;
  today: DateKey | null;
  setDate: (date: DateKey) => void;
} {
  const today = useLogicalToday();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const requested = params.get("date");
  const date = !today
    ? null
    : requested && isDateKey(requested) && requested < today
      ? requested
      : today;

  function setDate(next: DateKey) {
    if (!today) return;
    router.replace(next >= today ? pathname : `${pathname}?date=${next}`, { scroll: false });
  }

  return { date, today, setDate };
}
