"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { addDays, addMonths, format, getDay, startOfWeek, type Day } from "date-fns";
import type { DateKey } from "@/types";
import { getMonthRange, parseDateKey, shiftDateKey, toDateKey } from "@/lib/dates";
import { toPercent } from "@/lib/scoring";
import { ProgressRing } from "@/components/ui/progress-ring";
import { cn } from "@/lib/utils";
import type { CalendarDay, HistoryDayStatus, MonthModel } from "./model";

const STATUS_LABEL: Record<HistoryDayStatus, string> = {
  complete: "complete",
  partial: "partly answered",
  none: "no record",
  "before-start": "before tracking started",
  future: "upcoming",
};

/**
 * Month grid following the date-picker keyboard pattern: one tab stop;
 * arrows move by day/week, Home/End to week edges, PageUp/PageDown by month.
 */
export function MonthCalendar({
  model,
  selected,
  today,
  weekStartsOn,
  onSelect,
  onMonthChange,
}: {
  model: MonthModel;
  selected: DateKey;
  today: DateKey;
  weekStartsOn: Day;
  onSelect: (date: DateKey) => void;
  onMonthChange: (monthStart: DateKey) => void;
}) {
  const { range } = model;
  const inMonth = (date: DateKey) => date >= range.start && date <= range.end;
  const [focused, setFocused] = useState<DateKey>(selected);
  const tabStop = inMonth(focused)
    ? focused
    : inMonth(selected)
      ? selected
      : today < range.end
        ? today
        : range.start;

  const tableRef = useRef<HTMLTableElement>(null);
  const pendingFocus = useRef<DateKey | null>(null);
  useEffect(() => {
    if (!pendingFocus.current) return;
    const cell = tableRef.current?.querySelector<HTMLButtonElement>(
      `[data-date="${pendingFocus.current}"]`
    );
    if (cell) {
      cell.focus();
      pendingFocus.current = null;
    }
  });

  function moveTo(target: DateKey) {
    const clamped = target > today ? today : target;
    if (!inMonth(clamped)) onMonthChange(getMonthRange(clamped).start);
    setFocused(clamped);
    pendingFocus.current = clamped;
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: DateKey) {
    const weekday = (getDay(parseDateKey(date)) - weekStartsOn + 7) % 7;
    const targets: Record<string, () => DateKey> = {
      ArrowLeft: () => shiftDateKey(date, -1),
      ArrowRight: () => shiftDateKey(date, 1),
      ArrowUp: () => shiftDateKey(date, -7),
      ArrowDown: () => shiftDateKey(date, 7),
      Home: () => shiftDateKey(date, -weekday),
      End: () => shiftDateKey(date, 6 - weekday),
      PageUp: () => toDateKey(addMonths(parseDateKey(date), -1)),
      PageDown: () => toDateKey(addMonths(parseDateKey(date), 1)),
    };
    const target = targets[event.key];
    if (!target) return;
    event.preventDefault();
    moveTo(target());
  }

  const weekdayStart = startOfWeek(new Date(2026, 0, 7), { weekStartsOn });
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays(weekdayStart, i));

  return (
    <table
      ref={tableRef}
      role="grid"
      aria-label={format(parseDateKey(range.start), "MMMM yyyy")}
      className="w-full table-fixed border-separate border-spacing-1"
    >
      <thead>
        <tr>
          {weekdays.map((day) => (
            <th
              key={day.toISOString()}
              scope="col"
              abbr={format(day, "EEEE")}
              className="pb-1 type-caption font-medium text-muted-foreground"
            >
              {format(day, "EEE")}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {model.weeks.map((week, i) => (
          <tr key={i}>
            {week.map((day, j) => (
              <td key={day?.date ?? `pad-${i}-${j}`} className="p-0">
                {day && (
                  <DayCell
                    day={day}
                    selected={day.date === selected}
                    tabIndex={day.date === tabStop ? 0 : -1}
                    onSelect={() => {
                      setFocused(day.date);
                      onSelect(day.date);
                    }}
                    onKeyDown={(event) => onKeyDown(event, day.date)}
                  />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function DayCell({
  day,
  selected,
  tabIndex,
  onSelect,
  onKeyDown,
}: {
  day: CalendarDay;
  selected: boolean;
  tabIndex: number;
  onSelect: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const date = parseDateKey(day.date);
  const future = day.status === "future";
  const muted = future || day.status === "before-start";

  const details = [STATUS_LABEL[day.status]];
  if (day.answered > 0) {
    details.push(day.expected !== null ? `${day.answered} of ${day.expected} answered` : `${day.answered} answered`);
  }
  if (day.score !== null) details.push(`score ${toPercent(day.score)}%`);
  if (day.hasReflection) details.push("reflection written");

  return (
    <button
      type="button"
      data-date={day.date}
      tabIndex={tabIndex}
      disabled={future}
      aria-pressed={selected}
      aria-current={day.isToday ? "date" : undefined}
      aria-label={`${format(date, "EEEE d MMMM")}${day.isToday ? " (today)" : ""}: ${details.join(", ")}`}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "relative flex h-12 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg text-sm tabular-nums transition-colors outline-none sm:h-16",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
        "hover:bg-muted disabled:cursor-default disabled:hover:bg-transparent",
        selected && "bg-accent ring-2 ring-primary hover:bg-accent",
        muted ? "text-muted-foreground/70" : "text-foreground",
        day.isToday && "font-semibold text-primary"
      )}
    >
      <span>{date.getDate()}</span>
      <StatusMark day={day} />
      {day.hasReflection && (
        <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-chart-3" aria-hidden />
      )}
    </button>
  );
}

/** Ring for completion; a dot when answers exist but completion is unknown. */
function StatusMark({ day }: { day: CalendarDay }) {
  if (day.status === "complete") return <ProgressRing value={1} tone="success" size={14} />;
  if (day.status === "partial") {
    return day.completion !== null ? (
      <ProgressRing value={day.completion} size={14} />
    ) : (
      <span className="size-1.5 rounded-full bg-primary" aria-hidden />
    );
  }
  return <span className="h-3.5" aria-hidden />;
}

export function CalendarLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 type-caption text-muted-foreground" aria-label="Legend">
      <li className="flex items-center gap-1.5">
        <ProgressRing value={1} tone="success" size={14} /> Complete
      </li>
      <li className="flex items-center gap-1.5">
        <ProgressRing value={0.6} size={14} /> Partly answered
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-1.5 rounded-full bg-chart-3" aria-hidden /> Reflection written
      </li>
      <li className="flex items-center gap-1.5">
        <span className="font-medium text-foreground">12</span> No mark: nothing recorded
      </li>
    </ul>
  );
}
