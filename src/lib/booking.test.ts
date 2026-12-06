import { describe, expect, it } from "vitest";

import {
  bookingPhase,
  findConflict,
  isItemFree,
  nights,
  nowSlotKey,
  overlaps,
  parseSlotKey,
  toDateKey,
  toSlotKey,
  validateBooking,
} from "@/lib/booking";
import type { Booking, Item } from "@/lib/booking";

function booking(
  start: string,
  end: string,
  extra: Partial<Booking> = {},
): Booking {
  return { id: "test", itemId: "van", userId: "u1", start, end, ...extra };
}

const items: Item[] = [
  {
    id: "van",
    code: "V-01",
    name: "Ford F-150",
    categoryId: "vehicles",
    description: "",
    location: "Bay 3",
    status: "active",
  },
  {
    id: "old",
    code: "V-02",
    name: "Old truck",
    categoryId: "vehicles",
    description: "",
    location: "Bay 4",
    status: "out_of_service",
  },
];

// Monday 7 Dec 2026, 08:00 (months start at 0).
const now = new Date(2026, 11, 7, 8, 0);

describe("slot keys", () => {
  it("builds a slot key from a date and hour", () => {
    expect(toSlotKey("2026-12-08", 7)).toBe("2026-12-08T07:00");
    expect(toSlotKey("2026-12-08", 14)).toBe("2026-12-08T14:00");
  });

  it("parses a slot key back into date and hour", () => {
    expect(parseSlotKey("2026-12-08T14:00")).toEqual({
      date: "2026-12-08",
      hour: 14,
    });
  });

  it("pads single-digit months and days", () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("gives the key of the current hour", () => {
    expect(nowSlotKey(new Date(2026, 11, 7, 8, 45))).toBe("2026-12-07T08:00");
  });
});

describe("overlaps", () => {
  it("is true when two bookings share time", () => {
    const a = booking("2026-12-08T09:00", "2026-12-08T11:00");
    const b = booking("2026-12-08T10:00", "2026-12-08T12:00");
    expect(overlaps(a, b)).toBe(true);
    expect(overlaps(b, a)).toBe(true);
  });

  it("is true for an overnight overlap across days", () => {
    const a = booking("2026-12-08T14:00", "2026-12-10T10:00");
    const b = booking("2026-12-09T09:00", "2026-12-09T11:00");
    expect(overlaps(a, b)).toBe(true);
  });

  it("is false for back-to-back bookings at the same slot", () => {
    const a = booking("2026-12-08T09:00", "2026-12-09T09:00");
    const b = booking("2026-12-09T09:00", "2026-12-10T09:00");
    expect(overlaps(a, b)).toBe(false);
    expect(overlaps(b, a)).toBe(false);
  });

  it("is false for different items at the same time", () => {
    const a = booking("2026-12-08T09:00", "2026-12-08T11:00");
    const b = booking("2026-12-08T09:00", "2026-12-08T11:00", { itemId: "old" });
    expect(overlaps(a, b)).toBe(false);
  });
});

describe("findConflict", () => {
  const existing = [
    booking("2026-12-08T09:00", "2026-12-08T11:00", { id: "a" }),
    booking("2026-12-10T09:00", "2026-12-11T09:00", { id: "b" }),
  ];

  it("returns the booking in the way", () => {
    const request = booking("2026-12-10T14:00", "2026-12-10T16:00");
    expect(findConflict(request, existing)?.id).toBe("b");
  });

  it("returns undefined when the time is free", () => {
    const request = booking("2026-12-08T11:00", "2026-12-10T09:00");
    expect(findConflict(request, existing)).toBeUndefined();
  });

  it("ignores the booking being edited when given its id", () => {
    const request = booking("2026-12-08T09:00", "2026-12-08T11:00");
    expect(findConflict(request, existing)?.id).toBe("a");
    expect(findConflict(request, existing, "a")).toBeUndefined();
  });
});

describe("isItemFree", () => {
  const existing = [
    booking("2026-12-08T09:00", "2026-12-09T09:00", { id: "a" }),
  ];

  it("is false when the item is booked in that time", () => {
    expect(isItemFree("van", "2026-12-08T10:00", "2026-12-08T12:00", existing)).toBe(false);
  });

  it("is true for another item or another time", () => {
    expect(isItemFree("old", "2026-12-08T10:00", "2026-12-08T12:00", existing)).toBe(true);
    expect(isItemFree("van", "2026-12-09T09:00", "2026-12-09T12:00", existing)).toBe(true);
  });

  it("can ignore one booking", () => {
    expect(isItemFree("van", "2026-12-08T10:00", "2026-12-08T12:00", existing, "a")).toBe(true);
  });
});

describe("validateBooking", () => {
  function check(start: string, end: string, bookings: Booking[] = [], itemId = "van", ignoreId?: string) {
    return validateBooking(booking(start, end, { itemId }), bookings, items, now, ignoreId);
  }

  it("accepts a free multi-day loan", () => {
    expect(check("2026-12-08T14:00", "2026-12-10T10:00").ok).toBe(true);
  });

  it("accepts 7:00 to 7:00 the next day", () => {
    expect(check("2026-12-08T07:00", "2026-12-09T07:00").ok).toBe(true);
  });

  it("accepts pick-up at 19:00 with return the next morning", () => {
    expect(check("2026-12-08T19:00", "2026-12-09T09:00").ok).toBe(true);
  });

  it("rejects times that are not on the hour", () => {
    expect(check("2026-12-08T14:30", "2026-12-09T10:00")).toEqual({
      ok: false,
      reason: "Pick-up and return must be on the hour.",
    });
    expect(check("tomorrow", "2026-12-09T10:00").ok).toBe(false);
  });

  it("rejects a return that is not after the pick-up", () => {
    const message = "The return must be after the pick-up.";
    expect(check("2026-12-09T10:00", "2026-12-08T10:00")).toEqual({ ok: false, reason: message });
    expect(check("2026-12-09T10:00", "2026-12-09T10:00")).toEqual({ ok: false, reason: message });
  });

  it("rejects hours outside 7:00 to 19:00", () => {
    const message = "Pick-up and return must be between 7:00 and 19:00.";
    expect(check("2026-12-08T06:00", "2026-12-09T10:00")).toEqual({ ok: false, reason: message });
    expect(check("2026-12-08T10:00", "2026-12-09T20:00")).toEqual({ ok: false, reason: message });
  });

  it("accepts 14 days and rejects 15", () => {
    expect(check("2026-12-08T10:00", "2026-12-22T10:00").ok).toBe(true);
    expect(check("2026-12-08T10:00", "2026-12-23T10:00")).toEqual({
      ok: false,
      reason: "A booking can be 14 days at most.",
    });
  });

  it("measures length in real days across a daylight saving change", () => {
    // 14 days spanning a clock change is still 14 days, not 14 days minus an hour.
    expect(check("2027-03-01T10:00", "2027-03-15T10:00").ok).toBe(true);
    expect(check("2027-03-01T10:00", "2027-03-16T10:00").ok).toBe(false);
  });

  it("rejects a time that has already begun", () => {
    const message = "That time has already passed.";
    expect(check("2026-12-06T10:00", "2026-12-08T10:00")).toEqual({ ok: false, reason: message });
    expect(check("2026-12-07T08:00", "2026-12-08T10:00")).toEqual({ ok: false, reason: message });
  });

  it("accepts a later hour today", () => {
    expect(check("2026-12-07T09:00", "2026-12-08T10:00").ok).toBe(true);
  });

  it("rejects an item that does not exist", () => {
    expect(check("2026-12-08T10:00", "2026-12-09T10:00", [], "ghost")).toEqual({
      ok: false,
      reason: "That item no longer exists.",
    });
  });

  it("rejects an item that is out of service", () => {
    expect(check("2026-12-08T10:00", "2026-12-09T10:00", [], "old")).toEqual({
      ok: false,
      reason: "That item is out of service.",
    });
  });

  it("names the clash in the message", () => {
    const existing = booking("2026-12-08T14:00", "2026-12-09T10:00", { id: "x" });
    const result = check("2026-12-08T16:00", "2026-12-10T10:00", [existing]);
    expect(result).toEqual({
      ok: false,
      reason: "Already booked from Tue 8 Dec 14:00 to Wed 9 Dec 10:00.",
      conflict: existing,
    });
  });

  it("does not clash with the booking being edited", () => {
    const existing = booking("2026-12-08T14:00", "2026-12-09T10:00", { id: "x" });
    expect(check("2026-12-08T14:00", "2026-12-09T10:00", [existing]).ok).toBe(false);
    expect(check("2026-12-08T14:00", "2026-12-09T10:00", [existing], "van", "x").ok).toBe(true);
  });
});

describe("bookingPhase", () => {
  const b = booking("2026-12-08T14:00", "2026-12-10T10:00");

  it("is upcoming before the start", () => {
    expect(bookingPhase(b, new Date(2026, 11, 8, 13, 59))).toBe("upcoming");
  });

  it("is active from the start until the end", () => {
    expect(bookingPhase(b, new Date(2026, 11, 8, 14, 0))).toBe("active");
    expect(bookingPhase(b, new Date(2026, 11, 9, 22, 0))).toBe("active");
  });

  it("is past once the end hour is reached", () => {
    expect(bookingPhase(b, new Date(2026, 11, 10, 10, 0))).toBe("past");
  });
});

describe("nights", () => {
  it("counts calendar days between the dates", () => {
    expect(nights("2026-12-08T14:00", "2026-12-10T10:00")).toBe(2);
    expect(nights("2026-12-08T09:00", "2026-12-08T17:00")).toBe(0);
  });
});
