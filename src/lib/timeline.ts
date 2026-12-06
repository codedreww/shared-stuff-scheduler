import {
  CLOSE_HOUR,
  OPEN_HOUR,
  addHours,
  firstBookableHour,
  isItemFree,
  parseSlotKey,
  toDateKey,
  toSlotKey,
} from "@/lib/booking";
import type { Booking } from "@/lib/booking";

export type Bar = {
  leftPct: number;
  widthPct: number;
  clippedStart: boolean;
  clippedEnd: boolean;
};

const MS_PER_HOUR = 3_600_000;

/** Hours from midnight of rangeStartDate to a slot key, ignoring daylight saving. */
function hoursFromRangeStart(key: string, rangeStartDate: string): number {
  const utc = (date: string, hour: number) => {
    const [year, month, day] = date.split("-").map(Number);
    return Date.UTC(year, month - 1, day, hour);
  };
  const hour = Number(key.slice(11, 13));
  return (utc(key.slice(0, 10), hour) - utc(rangeStartDate, 0)) / MS_PER_HOUR;
}

/**
 * Where a booking sits on a timeline that spans `days` days from
 * rangeStartDate, as percentages of the full width. Parts outside the range
 * are cut off and flagged. Null when the booking is wholly outside.
 */
export function barFor(
  booking: Pick<Booking, "start" | "end">,
  rangeStartDate: string,
  days: number,
): Bar | null {
  const total = days * 24;
  const startHour = hoursFromRangeStart(booking.start, rangeStartDate);
  const endHour = hoursFromRangeStart(booking.end, rangeStartDate);

  if (endHour <= 0 || startHour >= total) {
    return null;
  }

  const clippedStart = startHour < 0;
  const clippedEnd = endHour > total;
  const left = clippedStart ? 0 : startHour;
  const right = clippedEnd ? total : endHour;

  const leftPct = (left / total) * 100;
  // When clipped at the end, finish exactly at 100 so rounding never overflows.
  const widthPct = clippedEnd ? 100 - leftPct : ((right - left) / total) * 100;
  return { leftPct, widthPct, clippedStart, clippedEnd };
}

/**
 * The slot under a horizontal position (0 to 100) on the timeline.
 * Snaps to the hour, and into the 7:00 to 19:00 desk hours of that day.
 */
export function slotAt(
  pct: number,
  rangeStartDate: string,
  days: number,
): string {
  const total = days * 24;
  const clamped = Math.min(Math.max(pct, 0), 100);
  // Floor, and stay one hour inside the range so 100% is still the last day.
  const hourOffset = Math.min(Math.floor((clamped / 100) * total), total - 1);

  const dayIndex = Math.floor(hourOffset / 24);
  const hour = Math.min(Math.max(hourOffset % 24, OPEN_HOUR), CLOSE_HOUR);

  const [year, month, day] = rangeStartDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + dayIndex));
  const dateKey = date.toISOString().slice(0, 10);
  return toSlotKey(dateKey, hour);
}

/** Usual pick-up and return hours for a booking started from the timeline. */
export const DEFAULT_PICKUP_HOUR = 9;
export const DEFAULT_RETURN_HOUR = 17;

/**
 * The booking range for a click (one day) or a drag (first to last day) on
 * the timeline. Pick-up is 9:00 on the first day, or the next hour that has
 * not begun if that is later; return is 17:00 on the last day. Days before
 * today are skipped. Null when every chosen day is in the past.
 */
export function draftRange(
  firstDate: string,
  lastDate: string,
  now: Date,
): { start: string; end: string } | null {
  const today = toDateKey(now);
  let first = firstDate <= lastDate ? firstDate : lastDate;
  const last = firstDate <= lastDate ? lastDate : firstDate;
  if (last < today) return null;
  if (first < today) first = today;

  let hour = firstBookableHour(first, now);
  if (hour === null) {
    // Too late to pick up on that day: start the next morning instead.
    first = parseSlotKey(addHours(toSlotKey(first, 12), 24)).date;
    hour = OPEN_HOUR;
  }
  const startHour = Math.max(hour, DEFAULT_PICKUP_HOUR);
  const start = toSlotKey(first, startHour);

  if (last > first) return { start, end: toSlotKey(last, DEFAULT_RETURN_HOUR) };

  // One day: 17:00, or later that evening, or the next morning.
  if (startHour < DEFAULT_RETURN_HOUR) return { start, end: toSlotKey(first, DEFAULT_RETURN_HOUR) };
  if (startHour < CLOSE_HOUR) return { start, end: toSlotKey(first, CLOSE_HOUR) };
  return { start, end: toSlotKey(parseSlotKey(addHours(start, 24)).date, DEFAULT_PICKUP_HOUR) };
}

/**
 * The first one-day range (as draftRange makes it) from `fromDate` onwards,
 * within `days` days, that is free on this item. Used to pre-fill a Book
 * button. Falls back to the first day when every day clashes; null only when
 * all the days are in the past.
 */
export function firstFreeDraft(
  itemId: string,
  fromDate: string,
  days: number,
  bookings: Booking[],
  now: Date,
): { start: string; end: string } | null {
  let fallback: { start: string; end: string } | null = null;
  for (let i = 0; i < days; i++) {
    const date = parseSlotKey(addHours(toSlotKey(fromDate, 12), 24 * i)).date;
    const range = draftRange(date, date, now);
    if (!range) continue;
    fallback ??= range;
    if (isItemFree(itemId, range.start, range.end, bookings)) return range;
  }
  return fallback;
}

/** A date key moved by whole days ("2026-12-31", 1 → "2027-01-01"). */
export function shiftDate(dateKey: string, days: number): string {
  return parseSlotKey(addHours(toSlotKey(dateKey, 12), 24 * days)).date;
}

/** The `count` date keys of a timeline range starting on `startDate`. */
export function rangeDays(startDate: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftDate(startDate, i));
}

/** True when nothing is booked on the item at any hour of `dateKey`. */
export function isDayFree(itemId: string, dateKey: string, bookings: Booking[]): boolean {
  return isItemFree(itemId, toSlotKey(dateKey, 0), toSlotKey(shiftDate(dateKey, 1), 0), bookings);
}
