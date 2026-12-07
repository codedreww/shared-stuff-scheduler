import { describe, expect, it } from "vitest";

import {
  barFor,
  draftRange,
  firstFreeDraft,
  isDayFree,
  rangeDays,
  shiftDate,
  slotAt,
} from "@/lib/timeline";

const RANGE = "2026-12-07";

describe("barFor", () => {
  it("places a one-day booking at the start of a week", () => {
    const bar = barFor({ start: "2026-12-07T00:00", end: "2026-12-08T00:00" }, RANGE, 7);
    expect(bar?.leftPct).toBe(0);
    expect(bar?.widthPct).toBeCloseTo(14.2857, 3);
    expect(bar?.clippedStart).toBe(false);
    expect(bar?.clippedEnd).toBe(false);
  });

  it("places a booking by its real hours", () => {
    const bar = barFor({ start: "2026-12-08T12:00", end: "2026-12-08T18:00" }, RANGE, 7);
    expect(bar?.leftPct).toBeCloseTo((36 / 168) * 100, 6);
    expect(bar?.widthPct).toBeCloseTo((6 / 168) * 100, 6);
  });

  it("clips a booking that starts before the range", () => {
    const bar = barFor({ start: "2026-12-06T10:00", end: "2026-12-08T00:00" }, RANGE, 7);
    expect(bar?.leftPct).toBe(0);
    expect(bar?.clippedStart).toBe(true);
    expect(bar?.widthPct).toBeCloseTo(14.2857, 3);
  });

  it("clips a booking that ends after the range", () => {
    const bar = barFor({ start: "2026-12-13T10:00", end: "2026-12-20T10:00" }, RANGE, 7);
    expect(bar?.clippedEnd).toBe(true);
    expect(bar?.clippedStart).toBe(false);
    expect((bar?.leftPct ?? 0) + (bar?.widthPct ?? 0)).toBe(100);
  });

  it("returns null for a booking wholly outside the range", () => {
    expect(barFor({ start: "2026-12-01T09:00", end: "2026-12-03T09:00" }, RANGE, 7)).toBeNull();
    expect(barFor({ start: "2026-12-14T09:00", end: "2026-12-15T09:00" }, RANGE, 7)).toBeNull();
    expect(barFor({ start: "2026-12-05T09:00", end: "2026-12-07T00:00" }, RANGE, 7)).toBeNull();
  });
});

describe("slotAt", () => {
  it("maps a position to the hour under it", () => {
    // 1.5 days into a 7-day range is day 2 at 12:00.
    expect(slotAt((36 / 168) * 100, RANGE, 7)).toBe("2026-12-08T12:00");
  });

  it("snaps early hours up to 7:00", () => {
    expect(slotAt((2 / 168) * 100, RANGE, 7)).toBe("2026-12-07T07:00");
  });

  it("snaps late hours down to 19:00", () => {
    expect(slotAt((22 / 168) * 100, RANGE, 7)).toBe("2026-12-07T19:00");
  });

  it("stays inside the range at the edges", () => {
    expect(slotAt(0, RANGE, 7)).toBe("2026-12-07T07:00");
    expect(slotAt(100, RANGE, 7)).toBe("2026-12-13T19:00");
  });
});

describe("draftRange", () => {
  // Mon 7 Dec 2026, 10:30 local time.
  const now = new Date(2026, 11, 7, 10, 30);

  it("books 9:00 to 17:00 on a future day", () => {
    expect(draftRange("2026-12-09", "2026-12-09", now)).toEqual({
      start: "2026-12-09T09:00",
      end: "2026-12-09T17:00",
    });
  });

  it("starts at the next hour today once 9:00 has passed", () => {
    expect(draftRange("2026-12-07", "2026-12-07", now)).toEqual({
      start: "2026-12-07T11:00",
      end: "2026-12-07T17:00",
    });
  });

  it("returns at closing time when picked up after 17:00", () => {
    expect(draftRange("2026-12-07", "2026-12-07", new Date(2026, 11, 7, 17, 10))).toEqual({
      start: "2026-12-07T18:00",
      end: "2026-12-07T19:00",
    });
  });

  it("moves to the next morning once the last pick-up has passed", () => {
    expect(draftRange("2026-12-07", "2026-12-07", new Date(2026, 11, 7, 19, 30))).toEqual({
      start: "2026-12-08T09:00",
      end: "2026-12-08T17:00",
    });
  });

  it("spans a drag from 9:00 on the first day to 17:00 on the last, either direction", () => {
    const range = { start: "2026-12-08T09:00", end: "2026-12-10T17:00" };
    expect(draftRange("2026-12-08", "2026-12-10", now)).toEqual(range);
    expect(draftRange("2026-12-10", "2026-12-08", now)).toEqual(range);
  });

  it("skips past days in a drag, and refuses one that is all in the past", () => {
    expect(draftRange("2026-12-05", "2026-12-08", now)).toEqual({
      start: "2026-12-07T11:00",
      end: "2026-12-08T17:00",
    });
    expect(draftRange("2026-12-05", "2026-12-06", now)).toBeNull();
  });
});

describe("firstFreeDraft", () => {
  const now = new Date(2026, 11, 7, 10, 30);
  const busy = (start: string, end: string) => ({ id: start, itemId: "van", userId: "u1", start, end });

  it("takes the first day when it is free", () => {
    expect(firstFreeDraft("van", "2026-12-08", 7, [], now)).toEqual({
      start: "2026-12-08T09:00",
      end: "2026-12-08T17:00",
    });
  });

  it("skips days that clash", () => {
    const bookings = [busy("2026-12-07T09:00", "2026-12-09T12:00")];
    expect(firstFreeDraft("van", "2026-12-07", 7, bookings, now)).toEqual({
      start: "2026-12-10T09:00",
      end: "2026-12-10T17:00",
    });
  });

  it("falls back to the first day when nothing is free, and to null in the past", () => {
    const bookings = [busy("2026-12-01T09:00", "2026-12-30T12:00")];
    expect(firstFreeDraft("van", "2026-12-08", 3, bookings, now)?.start).toBe("2026-12-08T09:00");
    expect(firstFreeDraft("van", "2026-11-30", 3, [], now)).toBeNull();
  });
});

describe("shiftDate and rangeDays", () => {
  it("moves across month and year ends, both ways", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-12-06", 7)).toBe("2026-12-13");
    expect(shiftDate("2026-12-06", -7)).toBe("2026-11-29");
  });

  it("lists seven days from any start day, not just a Monday", () => {
    expect(rangeDays("2026-12-06", 7)).toEqual([
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
    expect(rangeDays("2026-12-29", 7).at(-1)).toBe("2027-01-04");
  });
});

describe("isDayFree", () => {
  const bookings = [
    { id: "1", itemId: "a", userId: "u", start: "2026-12-08T17:00", end: "2026-12-09T07:00" },
  ];

  it("is false for each day a booking touches, overnight included", () => {
    expect(isDayFree("a", "2026-12-08", bookings)).toBe(false);
    expect(isDayFree("a", "2026-12-09", bookings)).toBe(false);
  });

  it("is true for other days and other items", () => {
    expect(isDayFree("a", "2026-12-10", bookings)).toBe(true);
    expect(isDayFree("b", "2026-12-08", bookings)).toBe(true);
  });
});
