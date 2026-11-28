"use client";

import { useRef } from "react";
import { format } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { DateKey } from "@/types";
import { isDateKey, parseDateKey, shiftDateKey } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/**
 * Previous / date / next. The date opens the platform's native picker
 * (comfortable on Android and iOS). Dates after `max` (today) are blocked.
 */
export function DateNavigator({
  date,
  max,
  onChange,
}: {
  date: DateKey;
  max: DateKey;
  onChange: (date: DateKey) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const parsed = parseDateKey(date);
  const isMax = date >= max;
  const label = isMax ? `Today · ${format(parsed, "EEE d MMM")}` : format(parsed, "EEEE, d MMM");

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <Tooltip content="Previous day">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous day"
          onClick={() => onChange(shiftDateKey(date, -1))}
        >
          <ChevronLeft />
        </Button>
      </Tooltip>

      <div className="relative min-w-0">
        <Button variant="ghost" size="sm" onClick={openPicker} className="max-w-full font-semibold">
          <CalendarDays className="text-muted-foreground" aria-hidden />
          <span className="truncate">{label}</span>
          <span className="sr-only">, choose another date</span>
        </Button>
        <input
          ref={inputRef}
          type="date"
          value={date}
          max={max}
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const next = event.target.value;
            if (isDateKey(next) && next <= max) onChange(next);
          }}
          className="pointer-events-none absolute inset-0 opacity-0"
        />
      </div>

      <Tooltip content="Next day">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next day"
          disabled={isMax}
          onClick={() => onChange(shiftDateKey(date, 1))}
        >
          <ChevronRight />
        </Button>
      </Tooltip>
    </div>
  );
}
