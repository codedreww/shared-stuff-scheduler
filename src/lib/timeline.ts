import { CLOSE_HOUR, OPEN_HOUR, toSlotKey } from "@/lib/booking";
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
