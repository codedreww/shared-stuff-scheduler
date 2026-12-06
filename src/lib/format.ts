// Display helpers. Pure: no React, no storage, no clock.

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
