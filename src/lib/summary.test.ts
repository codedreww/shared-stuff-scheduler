import { describe, expect, it } from "vitest";

import type { Booking, Category, Item, User } from "@/lib/booking";
import {
  availabilityByCategory,
  bookingsAhead,
  dueBackText,
  dueBackToday,
  filterBookings,
  greeting,
  groupByPhase,
  isWithinDay,
  itemNow,
  itemStatusCounts,
  liveBookingCount,
  relativeSlot,
  startingToday,
  startsText,
} from "@/lib/summary";

// Mon 7 Dec 2026, 10:30 local time.
const NOW = new Date(2026, 11, 7, 10, 30);

const b = (id: string, itemId: string, start: string, end: string, userId = "u1"): Booking => ({
  id,
  itemId,
  userId,
  start,
  end,
});

const item = (id: string, categoryId: string, status: Item["status"] = "active"): Item => ({
  id,
  code: id.toUpperCase(),
  name: `Item ${id}`,
  categoryId,
  description: "",
  location: "",
  status,
});

describe("relativeSlot and friends", () => {
  it("says today, tomorrow or yesterday when it can", () => {
    expect(relativeSlot("2026-12-07T17:00", NOW)).toBe("today 17:00");
    expect(relativeSlot("2026-12-08T09:00", NOW)).toBe("tomorrow 09:00");
    expect(relativeSlot("2026-12-06T09:00", NOW)).toBe("yesterday 09:00");
  });

  it("falls back to the full date", () => {
    expect(relativeSlot("2026-12-10T10:00", NOW)).toBe("Thu 10 Dec 10:00");
  });

  it("works across a month end", () => {
    expect(relativeSlot("2027-01-01T08:00", new Date(2026, 11, 31, 12))).toBe("tomorrow 08:00");
  });

  it("builds due-back and start lines", () => {
    expect(dueBackText("2026-12-08T10:00", NOW)).toBe("Due back tomorrow 10:00");
    expect(startsText("2026-12-07T14:00", NOW)).toBe("Starts today 14:00");
    expect(startsText("2026-12-08T09:00", NOW)).toBe("Starts tomorrow 09:00");
    expect(startsText("2026-12-10T09:00", NOW)).toBeNull();
  });
});

describe("isWithinDay", () => {
  it("is true up to 24 hours ahead", () => {
    expect(isWithinDay("2026-12-07T17:00", NOW)).toBe(true);
    expect(isWithinDay("2026-12-08T10:00", NOW)).toBe(true);
  });

  it("is false further out or in the past", () => {
    expect(isWithinDay("2026-12-08T11:00", NOW)).toBe(false);
    expect(isWithinDay("2026-12-07T09:00", NOW)).toBe(false);
  });
});

describe("greeting", () => {
  it("follows the time of day", () => {
    expect(greeting(new Date(2026, 11, 7, 8))).toBe("Good morning");
    expect(greeting(new Date(2026, 11, 7, 12))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 11, 7, 18))).toBe("Good evening");
  });
});

describe("groupByPhase", () => {
  const bookings = [
    b("old", "a", "2026-12-01T09:00", "2026-12-02T09:00"),
    b("older", "a", "2026-11-20T09:00", "2026-11-21T09:00"),
    b("out-late", "b", "2026-12-06T09:00", "2026-12-10T17:00"),
    b("out-soon", "c", "2026-12-06T09:00", "2026-12-07T17:00"),
    b("later", "a", "2026-12-12T09:00", "2026-12-13T17:00"),
    b("soon", "a", "2026-12-08T09:00", "2026-12-09T17:00"),
  ];

  it("sorts each phase soonest first, past most recent first", () => {
    const groups = groupByPhase(bookings, NOW);
    expect(groups.active.map((x) => x.id)).toEqual(["out-soon", "out-late"]);
    expect(groups.upcoming.map((x) => x.id)).toEqual(["soon", "later"]);
    expect(groups.past.map((x) => x.id)).toEqual(["old", "older"]);
  });

  it("does not reorder the list it was given", () => {
    const copy = [...bookings];
    groupByPhase(bookings, NOW);
    expect(bookings).toEqual(copy);
  });
});

describe("filterBookings", () => {
  const items = [item("v1", "vehicles"), item("p1", "projectors")];
  const users: User[] = [
    { id: "u1", name: "Mary Doe", role: "employee" },
    { id: "u2", name: "Alex Roe", role: "employee" },
  ];
  const bookings = [
    b("1", "v1", "2026-12-08T09:00", "2026-12-08T17:00", "u1"),
    b("2", "p1", "2026-12-08T09:00", "2026-12-08T17:00", "u2"),
    b("3", "gone", "2026-12-08T09:00", "2026-12-08T17:00", "u2"),
  ];
  const ids = (list: Booking[]) => list.map((x) => x.id);

  it("matches everything with no filter", () => {
    expect(ids(filterBookings(bookings, { categoryId: null, query: " " }, items, users))).toEqual([
      "1",
      "2",
      "3",
    ]);
  });

  it("filters by category", () => {
    expect(ids(filterBookings(bookings, { categoryId: "vehicles", query: "" }, items, users))).toEqual(["1"]);
  });

  it("searches person, item name and code, ignoring case", () => {
    expect(ids(filterBookings(bookings, { categoryId: null, query: "alex" }, items, users))).toEqual(["2", "3"]);
    expect(ids(filterBookings(bookings, { categoryId: null, query: "P1" }, items, users))).toEqual(["2"]);
    expect(ids(filterBookings(bookings, { categoryId: null, query: "item v" }, items, users))).toEqual(["1"]);
  });
});

describe("today's lists", () => {
  const bookings = [
    b("back-today", "a", "2026-12-05T09:00", "2026-12-07T17:00"),
    b("back-earlier", "d", "2026-12-05T09:00", "2026-12-07T12:00"),
    b("back-tomorrow", "b", "2026-12-05T09:00", "2026-12-08T17:00"),
    b("returned", "c", "2026-12-06T09:00", "2026-12-07T09:00"),
    b("starts-later", "c", "2026-12-07T15:00", "2026-12-08T09:00"),
    b("started", "e", "2026-12-07T08:00", "2026-12-09T09:00"),
    b("starts-tomorrow", "f", "2026-12-08T08:00", "2026-12-09T09:00"),
    b("same-day", "g", "2026-12-07T16:00", "2026-12-07T18:00"),
  ];

  it("lists what is due back today, earliest first", () => {
    expect(dueBackToday(bookings, NOW).map((x) => x.id)).toEqual(["back-earlier", "back-today", "same-day"]);
  });

  it("lists what starts today and has not ended", () => {
    expect(startingToday(bookings, NOW).map((x) => x.id)).toEqual(["started", "starts-later", "same-day"]);
  });
});

describe("availabilityByCategory", () => {
  const categories: Category[] = [
    { id: "vehicles", name: "Vehicles", icon: "car", color: "blue" },
    { id: "empty", name: "Empty", icon: "box", color: "green" },
  ];
  const items = [item("v1", "vehicles"), item("v2", "vehicles"), item("v3", "vehicles", "out_of_service")];

  it("counts free in-service items per category", () => {
    const bookings = [
      b("out", "v1", "2026-12-06T09:00", "2026-12-08T17:00"),
      b("later", "v2", "2026-12-09T09:00", "2026-12-10T17:00"),
    ];
    expect(availabilityByCategory(categories, items, bookings, NOW)).toEqual([
      { category: categories[0], free: 1, total: 2, outOfService: 1 },
      { category: categories[1], free: 0, total: 0, outOfService: 0 },
    ]);
  });
});

describe("liveBookingCount", () => {
  it("counts active and upcoming bookings on the item only", () => {
    const bookings = [
      b("past", "v1", "2026-12-01T09:00", "2026-12-02T09:00"),
      b("now", "v1", "2026-12-06T09:00", "2026-12-08T17:00"),
      b("next", "v1", "2026-12-09T09:00", "2026-12-10T17:00"),
      b("other", "v2", "2026-12-09T09:00", "2026-12-10T17:00"),
    ];
    expect(liveBookingCount("v1", bookings, NOW)).toBe(2);
    expect(liveBookingCount("v3", bookings, NOW)).toBe(0);
  });
});

describe("itemStatusCounts", () => {
  it("counts each item once: out of service first, then out, else free", () => {
    const items = [item("a", "c"), item("b", "c"), item("c", "c"), item("d", "c", "out_of_service")];
    const bookings = [
      b("1", "a", "2026-12-07T09:00", "2026-12-08T09:00"), // out now
      b("2", "b", "2026-12-08T09:00", "2026-12-09T09:00"), // upcoming: still free
      b("3", "d", "2026-12-07T09:00", "2026-12-08T09:00"), // out but out of service
    ];
    expect(itemStatusCounts(items, bookings, NOW)).toEqual({ free: 2, out: 1, offline: 1 });
  });
});

describe("itemNow", () => {
  const bookings = [b("1", "a", "2026-12-07T09:00", "2026-12-08T09:00")];

  it("is out with the booking under way", () => {
    expect(itemNow(item("a", "c"), bookings, NOW)).toEqual({ kind: "out", booking: bookings[0] });
  });

  it("is free when nothing is under way", () => {
    expect(itemNow(item("b", "c"), bookings, NOW)).toEqual({ kind: "free" });
  });

  it("is out of service whatever its bookings", () => {
    expect(itemNow(item("a", "c", "out_of_service"), bookings, NOW)).toEqual({ kind: "off" });
  });
});

describe("bookingsAhead", () => {
  it("lists bookings out now or starting within the window, soonest first", () => {
    const bookings = [
      b("later", "a", "2026-12-20T09:00", "2026-12-21T09:00"), // 13 days ahead: in
      b("far", "a", "2026-12-21T09:00", "2026-12-22T09:00"), // starts on day 14: out
      b("now", "a", "2026-12-07T09:00", "2026-12-08T09:00"),
      b("past", "a", "2026-12-01T09:00", "2026-12-02T09:00"),
      b("other", "x", "2026-12-08T09:00", "2026-12-09T09:00"),
    ];
    expect(bookingsAhead("a", bookings, NOW, 14).map((x) => x.id)).toEqual(["now", "later"]);
  });
});
