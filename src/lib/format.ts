import { format } from "date-fns";

import { parseSlotKey } from "@/lib/booking";

/** The local Date that a slot key "2026-12-08T14:00" stands for. */
function slotToDate(key: string): Date {
  const { date, hour } = parseSlotKey(key);
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day, hour); // months start at 0
}

/** "Tue 8 Dec 14:00" */
export function formatSlot(key: string): string {
  return format(slotToDate(key), "EEE d MMM HH:mm");
}

/**
 * A range written compactly: "Tue 8 Dec 15:00 to 17:00" on one day,
 * otherwise as formatRange.
 */
export function formatSpan(start: string, end: string): string {
  if (start.slice(0, 10) === end.slice(0, 10)) return `${formatSlot(start)} to ${end.slice(11, 16)}`;
  return formatRange(start, end);
}

/** "Tue 8 Dec 14:00 to Thu 10 Dec 10:00" */
export function formatRange(start: string, end: string): string {
  return `${formatSlot(start)} to ${formatSlot(end)}`;
}

/** "Mary Doe" → "MD", "Cher" → "C". At most two letters. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** "Mary Doe" → "Mary" */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** "Tue 14:00": weekday and hour, for labels inside timeline bars. */
export function formatShortSlot(key: string): string {
  return format(slotToDate(key), "EEE HH:mm");
}

/**
 * A range for a timeline bar: "Tue 14:00 – Thu 10:00". Six days or more adds
 * the day of the month, "Wed 9 07:00 – Wed 16 17:00", because the loan can
 * then end on the weekday it started on.
 */
export function formatShortRange(start: string, end: string): string {
  const days = (slotToDate(end).getTime() - slotToDate(start).getTime()) / 86_400_000;
  if (days < 6) return `${formatShortSlot(start)} – ${formatShortSlot(end)}`;
  const long = (key: string) => format(slotToDate(key), "EEE d HH:mm");
  return `${long(start)} – ${long(end)}`;
}

/** The local Date at midnight of a date key "2026-12-08". */
export function dateKeyToDate(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** "Tue 8 Dec 2026" for a date key. */
export function formatDay(dateKey: string): string {
  return format(dateKeyToDate(dateKey), "EEE d MMM yyyy");
}

/** 7 → "07:00" */
export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

/** "Same day", "1 night", "3 nights". */
export function formatNights(count: number): string {
  if (count <= 0) return "Same day";
  return count === 1 ? "1 night" : `${count} nights`;
}

/**
 * Seven days from any start day, written compactly:
 * "6 – 12 Dec 2026", "30 Nov – 6 Dec 2026", "28 Dec 2026 – 3 Jan 2027".
 */
export function formatWeekRange(startDateKey: string): string {
  const first = dateKeyToDate(startDateKey);
  const last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6);
  if (first.getFullYear() !== last.getFullYear()) {
    return `${format(first, "d MMM yyyy")} – ${format(last, "d MMM yyyy")}`;
  }
  if (first.getMonth() !== last.getMonth()) {
    return `${format(first, "d MMM")} – ${format(last, "d MMM yyyy")}`;
  }
  return `${format(first, "d")} – ${format(last, "d MMM yyyy")}`;
}
