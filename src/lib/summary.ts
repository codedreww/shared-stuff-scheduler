// Lists and wording for the dashboard and the bookings pages.
// Pure: no React, no storage, no clock (`now` is a parameter).

import { bookingPhase, parseSlotKey, toDateKey, toSlotKey } from "@/lib/booking";
import type { Booking, BookingPhase, Category, Item, User } from "@/lib/booking";
import { formatHour, formatSlot } from "@/lib/format";
import { shiftDate } from "@/lib/timeline";

/** The local Date a slot key stands for. */
function slotTime(key: string): number {
  const { date, hour } = parseSlotKey(key);
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, hour).getTime();
}

/** "today 17:00", "tomorrow 10:00", otherwise "Thu 10 Dec 10:00". */
export function relativeSlot(key: string, now: Date): string {
  const { date, hour } = parseSlotKey(key);
  const today = toDateKey(now);
  if (date === today) return `today ${formatHour(hour)}`;
  if (date === shiftDate(today, 1)) return `tomorrow ${formatHour(hour)}`;
  if (date === shiftDate(today, -1)) return `yesterday ${formatHour(hour)}`;
  return formatSlot(key);
}

/** "Due back tomorrow 10:00" */
export function dueBackText(end: string, now: Date): string {
  return `Due back ${relativeSlot(end, now)}`;
}

/**
 * "Starts today 14:00" or "Starts tomorrow 09:00". Null when the pick-up is
 * further off, since the date range already says when.
 */
export function startsText(start: string, now: Date): string | null {
  const today = toDateKey(now);
  const date = parseSlotKey(start).date;
  if (date !== today && date !== shiftDate(today, 1)) return null;
  return `Starts ${relativeSlot(start, now)}`;
}

/** True when the slot is less than 24 hours away (and not already past). */
export function isWithinDay(key: string, now: Date): boolean {
  const ms = slotTime(key) - now.getTime();
  return ms >= 0 && ms <= 24 * 3_600_000;
}

/** "Good morning" before noon, "Good afternoon" before 18:00, else "Good evening". */
export function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

type PhaseGroups = Record<BookingPhase, Booking[]>;

/**
 * Bookings split by phase, each sorted soonest first: active by return,
 * upcoming by pick-up, and past with the most recent first.
 */
export function groupByPhase(bookings: Booking[], now: Date): PhaseGroups {
  const groups: PhaseGroups = { active: [], upcoming: [], past: [] };
  for (const b of bookings) groups[bookingPhase(b, now)].push(b);
  groups.active.sort((a, b) => a.end.localeCompare(b.end));
  groups.upcoming.sort((a, b) => a.start.localeCompare(b.start));
  groups.past.sort((a, b) => b.end.localeCompare(a.end));
  return groups;
}

/**
 * Bookings in a category and matching a search on the person's name or the
 * item's name or code. An empty query and a null category match everything.
 */
export function filterBookings(
  bookings: Booking[],
  filter: { categoryId: string | null; query: string },
  items: Item[],
  users: User[],
): Booking[] {
  const words = filter.query.trim().toLowerCase();
  return bookings.filter((b) => {
    const item = items.find((i) => i.id === b.itemId);
    if (filter.categoryId && item?.categoryId !== filter.categoryId) return false;
    if (!words) return true;
    const person = users.find((u) => u.id === b.userId)?.name ?? "";
    const haystack = [person, item?.name ?? "", item?.code ?? ""].join(" ").toLowerCase();
    return haystack.includes(words);
  });
}

/** Bookings that start on the day `now` falls in and have not ended yet. */
export function startingToday(bookings: Booking[], now: Date): Booking[] {
  const today = toDateKey(now);
  return bookings
    .filter((b) => parseSlotKey(b.start).date === today && bookingPhase(b, now) !== "past")
    .sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * Bookings due back later today: those out now, and same-day loans that
 * have yet to be picked up.
 */
export function dueBackToday(bookings: Booking[], now: Date): Booking[] {
  const today = toDateKey(now);
  return bookings
    .filter((b) => bookingPhase(b, now) !== "past" && parseSlotKey(b.end).date === today)
    .sort((a, b) => a.end.localeCompare(b.end));
}

type CategoryAvailability = {
  category: Category;
  free: number;
  total: number;
  outOfService: number;
};

/**
 * For each category, how many in-service items it has, how many of those
 * nobody has out right now, and how many are out of service.
 */
export function availabilityByCategory(
  categories: Category[],
  items: Item[],
  bookings: Booking[],
  now: Date,
): CategoryAvailability[] {
  const out = new Set(
    bookings.filter((b) => bookingPhase(b, now) === "active").map((b) => b.itemId),
  );
  return categories.map((category) => {
    const inCategory = items.filter((i) => i.categoryId === category.id);
    const usable = inCategory.filter((i) => i.status === "active");
    return {
      category,
      total: usable.length,
      free: usable.filter((i) => !out.has(i.id)).length,
      outOfService: inCategory.length - usable.length,
    };
  });
}

/** How many bookings on an item are under way or yet to start. */
export function liveBookingCount(itemId: string, bookings: Booking[], now: Date): number {
  return bookings.filter((b) => b.itemId === itemId && bookingPhase(b, now) !== "past").length;
}

/**
 * Every item sorted into one of three states right now: free to book, out
 * with someone, or out of service (whether or not it is also out).
 */
export function itemStatusCounts(
  items: Item[],
  bookings: Booking[],
  now: Date,
): { free: number; out: number; offline: number } {
  const out = new Set(
    bookings.filter((b) => bookingPhase(b, now) === "active").map((b) => b.itemId),
  );
  const counts = { free: 0, out: 0, offline: 0 };
  for (const item of items) {
    if (item.status !== "active") counts.offline += 1;
    else if (out.has(item.id)) counts.out += 1;
    else counts.free += 1;
  }
  return counts;
}

/** What an item is doing right now. */
export type ItemNow =
  | { kind: "free" }
  | { kind: "out"; booking: Booking }
  | { kind: "off" };

/** Free, out with someone (and which booking), or out of service. */
export function itemNow(item: Item, bookings: Booking[], now: Date): ItemNow {
  if (item.status !== "active") return { kind: "off" };
  const out = bookings.find((b) => b.itemId === item.id && bookingPhase(b, now) === "active");
  return out ? { kind: "out", booking: out } : { kind: "free" };
}

/**
 * An item's bookings that are out now or start within the next `days` days,
 * soonest first. Used for "Upcoming bookings" on the item details.
 */
export function bookingsAhead(itemId: string, bookings: Booking[], now: Date, days: number): Booking[] {
  const until = toSlotKey(shiftDate(toDateKey(now), days), 0);
  return bookings
    .filter((b) => b.itemId === itemId && bookingPhase(b, now) !== "past" && b.start < until)
    .sort((a, b) => a.start.localeCompare(b.start));
}
