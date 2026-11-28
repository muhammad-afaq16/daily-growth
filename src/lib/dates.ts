import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isValid,
  parse,
  startOfMonth,
  startOfWeek,
  subDays,
  type Day,
} from "date-fns";
import type { DateKey } from "@/types";

const DATE_KEY_FORMAT = "yyyy-MM-dd";
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Formats a local Date as a DateKey (never via toISOString, which is UTC). */
export function toDateKey(date: Date): DateKey {
  return format(date, DATE_KEY_FORMAT);
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !DATE_KEY_PATTERN.test(value)) return false;
  const parsed = parse(value, DATE_KEY_FORMAT, new Date(0));
  return isValid(parsed) && toDateKey(parsed) === value;
}

/** Local midnight of the given key. */
export function parseDateKey(key: DateKey): Date {
  if (!isDateKey(key)) throw new RangeError(`Invalid date key: "${key}"`);
  return parse(key, DATE_KEY_FORMAT, new Date(0));
}

/**
 * The day a moment belongs to. Before `dayStartHour` it still counts as the
 * previous day, so finishing the checklist at 12:30 AM records "yesterday".
 * Works on calendar dates rather than subtracting hours, so DST is safe.
 */
export function getLogicalDate(now: Date, dayStartHour: number): DateKey {
  return toDateKey(now.getHours() < dayStartHour ? subDays(now, 1) : now);
}

/** The next moment a new logical day begins. */
export function getNextDayStart(now: Date, dayStartHour: number): Date {
  const boundary = new Date(now);
  boundary.setHours(dayStartHour, 0, 0, 0);
  return boundary > now ? boundary : addDays(boundary, 1);
}

export function shiftDateKey(key: DateKey, days: number): DateKey {
  return toDateKey(addDays(parseDateKey(key), days));
}

export interface DateRange {
  start: DateKey;
  end: DateKey;
}

export function getWeekRange(key: DateKey, weekStartsOn: Day): DateRange {
  const date = parseDateKey(key);
  return {
    start: toDateKey(startOfWeek(date, { weekStartsOn })),
    end: toDateKey(endOfWeek(date, { weekStartsOn })),
  };
}

export function getMonthRange(key: DateKey): DateRange {
  const date = parseDateKey(key);
  return {
    start: toDateKey(startOfMonth(date)),
    end: toDateKey(endOfMonth(date)),
  };
}

/** Every DateKey from start to end, inclusive. */
export function eachDateKey({ start, end }: DateRange): DateKey[] {
  if (start > end) return [];
  return eachDayOfInterval({
    start: parseDateKey(start),
    end: parseDateKey(end),
  }).map(toDateKey);
}

/** A day-of-week number (0 = Sunday … 6 = Saturday). */
export function isWeekday(value: unknown): value is Day {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 6;
}

/**
 * The date a `?date=` parameter asks for: honoured only for valid past
 * days; anything missing, malformed, today or in the future means today.
 */
export function resolveRequestedDate(requested: string | null | undefined, today: DateKey): DateKey {
  return requested && isDateKey(requested) && requested < today ? requested : today;
}
