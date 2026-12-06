import { describe, expect, it } from "vitest";

import {
  addHours,
  currentBooking,
  firstBookableHour,
  freeAlternatives,
  keepDuration,
  nextBooking,
} from "@/lib/booking";
import type { Booking, Item } from "@/lib/booking";

const item = (id: string, categoryId: string, status: Item["status"] = "active"): Item => ({
  id,
  code: id.toUpperCase(),
  name: id,
  categoryId,
  description: "",
  location: "",
  status,
});

const b = (id: string, itemId: string, start: string, end: string): Booking => ({
  id,
  itemId,
  userId: "u1",
  start,
  end,
});

// Mon 7 Dec 2026, 10:30 local time.
const NOW = new Date(2026, 11, 7, 10, 30);

describe("currentBooking and nextBooking", () => {
  const bookings = [
    b("past", "van", "2026-12-01T09:00", "2026-12-02T09:00"),
    b("now", "van", "2026-12-06T09:00", "2026-12-08T17:00"),
    b("later", "van", "2026-12-12T09:00", "2026-12-13T17:00"),
    b("soon", "van", "2026-12-09T09:00", "2026-12-10T17:00"),
    b("other", "car", "2026-12-08T09:00", "2026-12-08T17:00"),
  ];

  it("finds the booking under way", () => {
    expect(currentBooking("van", bookings, NOW)?.id).toBe("now");
    expect(currentBooking("car", bookings, NOW)).toBeUndefined();
  });

  it("finds the soonest upcoming booking, whatever the list order", () => {
    expect(nextBooking("van", bookings, NOW)?.id).toBe("soon");
    expect(nextBooking("car", bookings, NOW)?.id).toBe("other");
    expect(nextBooking("none", bookings, NOW)).toBeUndefined();
  });
});

describe("freeAlternatives", () => {
  const items = [
    item("v1", "vehicles"),
    item("v2", "vehicles"),
    item("v3", "vehicles", "out_of_service"),
    item("v4", "vehicles"),
    item("v5", "vehicles"),
    item("v6", "vehicles"),
    item("p1", "projectors"),
  ];
  const range = { itemId: "v1", start: "2026-12-08T09:00", end: "2026-12-09T17:00" };

  it("lists free, active items in the same category, at most three", () => {
    const bookings = [b("x", "v2", "2026-12-09T09:00", "2026-12-10T09:00")];
    expect(freeAlternatives(range, items, bookings).map((i) => i.id)).toEqual(["v4", "v5", "v6"]);
  });

  it("ignores the booking being edited", () => {
    const bookings = [b("mine", "v2", "2026-12-08T09:00", "2026-12-09T17:00")];
    expect(freeAlternatives(range, items, bookings, "mine", 1).map((i) => i.id)).toEqual(["v2"]);
  });

  it("returns nothing for an unknown item", () => {
    expect(freeAlternatives({ ...range, itemId: "nope" }, items, [])).toEqual([]);
  });
});

describe("addHours", () => {
  it("moves across days and months", () => {
    expect(addHours("2026-12-08T14:00", 20)).toBe("2026-12-09T10:00");
    expect(addHours("2026-12-31T19:00", 24)).toBe("2027-01-01T19:00");
    expect(addHours("2026-12-08T14:00", -15)).toBe("2026-12-07T23:00");
  });
});

describe("firstBookableHour", () => {
  it("is opening time on a future day", () => {
    expect(firstBookableHour("2026-12-08", NOW)).toBe(7);
  });
  it("is the next hour today", () => {
    expect(firstBookableHour("2026-12-07", NOW)).toBe(11);
    expect(firstBookableHour("2026-12-07", new Date(2026, 11, 7, 5, 0))).toBe(7);
  });
  it("is null for a past day or after the last pick-up today", () => {
    expect(firstBookableHour("2026-12-06", NOW)).toBeNull();
    expect(firstBookableHour("2026-12-07", new Date(2026, 11, 7, 19, 5))).toBeNull();
  });
});

describe("keepDuration", () => {
  it("keeps the same length", () => {
    expect(keepDuration("2026-12-08T09:00", "2026-12-10T17:00", "2026-12-11T09:00")).toBe(
      "2026-12-13T17:00",
    );
  });
  it("pulls a return after closing back to closing time", () => {
    expect(keepDuration("2026-12-08T07:00", "2026-12-08T19:00", "2026-12-09T09:00")).toBe(
      "2026-12-09T19:00",
    );
  });
  it("moves a return before opening to opening time", () => {
    expect(keepDuration("2026-12-08T18:00", "2026-12-09T08:00", "2026-12-10T19:00")).toBe(
      "2026-12-11T09:00",
    );
    expect(keepDuration("2026-12-08T09:00", "2026-12-08T19:00", "2026-12-09T19:00")).toBe(
      "2026-12-10T07:00",
    );
  });
  it("goes to the next morning when closing time would not be after the pick-up", () => {
    expect(keepDuration("2026-12-08T17:00", "2026-12-08T19:00", "2026-12-09T19:00")).toBe(
      "2026-12-10T07:00",
    );
  });
});
