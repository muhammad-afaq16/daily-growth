import { describe, expect, it } from "vitest";
import {
  eachDateKey,
  getLogicalDate,
  getMonthRange,
  getNextDayStart,
  getWeekRange,
  isDateKey,
  isWeekday,
  parseDateKey,
  resolveRequestedDate,
  shiftDateKey,
  toDateKey,
} from "./dates";

const at = (y: number, m: number, d: number, h = 0, min = 0) =>
  new Date(y, m - 1, d, h, min);

describe("getLogicalDate (day starts at 4 AM)", () => {
  it("counts 12:30 AM as the previous day", () => {
    expect(getLogicalDate(at(2026, 11, 29, 0, 30), 4)).toBe("2026-11-28");
  });
  it("counts 3:59 AM as the previous day", () => {
    expect(getLogicalDate(at(2026, 11, 29, 3, 59), 4)).toBe("2026-11-28");
  });
  it("starts the new day exactly at 4:00 AM", () => {
    expect(getLogicalDate(at(2026, 11, 29, 4, 0), 4)).toBe("2026-11-29");
  });
  it("keeps late evening on the same day", () => {
    expect(getLogicalDate(at(2026, 11, 28, 23, 59), 4)).toBe("2026-11-28");
  });
  it("crosses month and year boundaries", () => {
    expect(getLogicalDate(at(2027, 1, 1, 1), 4)).toBe("2026-12-31");
    expect(getLogicalDate(at(2026, 3, 1, 2), 4)).toBe("2026-02-28");
  });
  it("behaves like plain midnight when the hour is 0", () => {
    expect(getLogicalDate(at(2026, 11, 29, 0, 0), 0)).toBe("2026-11-29");
  });
});

describe("getNextDayStart", () => {
  it("is later today when before the boundary", () => {
    expect(getNextDayStart(at(2026, 11, 29, 1), 4)).toEqual(at(2026, 11, 29, 4));
  });
  it("is tomorrow when at or after the boundary", () => {
    expect(getNextDayStart(at(2026, 11, 29, 4), 4)).toEqual(at(2026, 11, 30, 4));
    expect(getNextDayStart(at(2026, 11, 29, 22), 4)).toEqual(at(2026, 11, 30, 4));
  });
});

describe("date keys", () => {
  it("formats local dates, not UTC", () => {
    expect(toDateKey(at(2026, 11, 28, 23, 30))).toBe("2026-11-28");
  });
  it("round-trips through parseDateKey", () => {
    expect(toDateKey(parseDateKey("2026-02-28"))).toBe("2026-02-28");
  });
  it.each(["2026-02-30", "2026-13-01", "26-11-28", "2026-1-5", "", "abc"])(
    "rejects invalid key %j",
    (key) => {
      expect(isDateKey(key)).toBe(false);
      expect(() => parseDateKey(key)).toThrow(RangeError);
    }
  );
  it("rejects non-strings", () => {
    expect(isDateKey(20261128)).toBe(false);
    expect(isDateKey(null)).toBe(false);
  });
  it("shifts across months", () => {
    expect(shiftDateKey("2026-11-30", 1)).toBe("2026-12-01");
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("ranges", () => {
  it("weeks start on Monday", () => {
    // 2026-11-28 is a Saturday
    expect(getWeekRange("2026-11-28", 1)).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    // Sunday belongs to the week that started the previous Monday
    expect(getWeekRange("2026-11-29", 1)).toEqual({ start: "2026-11-23", end: "2026-11-29" });
    expect(getWeekRange("2026-11-30", 1)).toEqual({ start: "2026-11-30", end: "2026-12-06" });
  });
  it("month range covers the whole month", () => {
    expect(getMonthRange("2028-02-10")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
  });
  it("eachDateKey is inclusive and empty for reversed ranges", () => {
    expect(eachDateKey({ start: "2026-11-29", end: "2026-12-01" })).toEqual([
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
    ]);
    expect(eachDateKey({ start: "2026-12-02", end: "2026-12-01" })).toEqual([]);
  });
});

describe("guards", () => {
  it("isWeekday accepts 0–6 integers only", () => {
    expect([0, 1, 6].every(isWeekday)).toBe(true);
    expect([7, -1, 1.5, "1", null].some(isWeekday)).toBe(false);
  });

  it("resolveRequestedDate honours only valid past days", () => {
    const today = "2026-11-28";
    expect(resolveRequestedDate("2026-11-27", today)).toBe("2026-11-27");
    expect(resolveRequestedDate("2026-11-28", today)).toBe(today);
    expect(resolveRequestedDate("2026-12-01", today)).toBe(today); // future
    expect(resolveRequestedDate("2026-02-30", today)).toBe(today); // invalid
    expect(resolveRequestedDate("<script>", today)).toBe(today);
    expect(resolveRequestedDate(null, today)).toBe(today);
  });
});
