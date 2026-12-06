import { format } from "date-fns";

export type Role = "employee" | "admin";
export type User = { id: string; name: string; role: Role };

export type CategoryIcon =
  | "car"
  | "projector"
  | "satellite"
  | "box"
  | "laptop"
  | "camera"
  | "wrench";
export type CategoryColor = "blue" | "violet" | "orange" | "pink" | "green";
export type Category = {
  id: string;
  name: string;
  icon: CategoryIcon;
  color: CategoryColor;
};

export type ItemStatus = "active" | "out_of_service";
export type Item = {
  id: string;
  code: string; // short human ID, unique, e.g. "V-01"
  name: string; // e.g. "Ford F-150"
  categoryId: string;
  description: string;
  location: string; // e.g. "Bay 3"
  status: ItemStatus;
};

export type Booking = {
  id: string;
  itemId: string;
  userId: string;
  start: string; // slot key "YYYY-MM-DDTHH:00", local time, inclusive
  end: string; // slot key, exclusive
};

/** A booking that has not been saved yet. */
export type BookingRequest = Omit<Booking, "id">;

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string; conflict?: Booking };

/** Pick-up and return both happen on the hour, from 7:00 to 19:00. */
export const OPEN_HOUR = 7;
export const CLOSE_HOUR = 19;

/** The longest loan, in days. */
export const MAX_DAYS = 14;

type Span = Pick<Booking, "itemId" | "start" | "end">;

const SLOT_KEY = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):00$/;

/** "2026-12-08" for a Date, in local time. */
export function toDateKey(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0"); // months start at 0
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/** "2026-12-08T14:00" from a date key and an hour. */
export function toSlotKey(date: string, hour: number): string {
  return `${date}T${String(hour).padStart(2, "0")}:00`;
}

/** Splits "2026-12-08T14:00" into { date: "2026-12-08", hour: 14 }. */
export function parseSlotKey(key: string): { date: string; hour: number } {
  return { date: key.slice(0, 10), hour: Number(key.slice(11, 13)) };
}

/** The slot key of the hour that `now` falls in. */
export function nowSlotKey(now: Date): string {
  return toSlotKey(toDateKey(now), now.getHours());
}

/** True for a well-formed slot key such as "2026-12-08T14:00". */
function isSlotKey(key: string): boolean {
  return SLOT_KEY.test(key);
}

/**
 * Hours since an arbitrary fixed point, using the key's own date and hour.
 * Built with Date.UTC so daylight saving never adds or removes an hour.
 */
function hoursOf(key: string): number {
  const match = SLOT_KEY.exec(key);
  if (!match) return NaN;
  const [, year, month, day, hour] = match.map(Number);
  return Date.UTC(year, month - 1, day, hour) / 3_600_000;
}

/** Nicer text for a slot key, like "Tue 8 Dec 14:00". */
function describeSlot(key: string): string {
  const { date, hour } = parseSlotKey(key);
  const [year, month, day] = date.split("-").map(Number);
  return format(new Date(year, month - 1, day, hour), "EEE d MMM HH:mm");
}

/**
 * True when two spans collide: same item, and their times intersect.
 * End is exclusive, so back-to-back bookings do not overlap.
 */
export function overlaps(a: Span, b: Span): boolean {
  return a.itemId === b.itemId && a.start < b.end && b.start < a.end;
}

/**
 * The first existing booking that collides with the request, if any.
 * Pass `ignoreId` when editing, so a booking never clashes with itself.
 */
export function findConflict(
  request: Span,
  bookings: Booking[],
  ignoreId?: string,
): Booking | undefined {
  for (const existing of bookings) {
    if (existing.id === ignoreId) continue;
    if (overlaps(request, existing)) {
      return existing;
    }
  }
  return undefined;
}

/** True when nothing else is booked on this item between start and end. */
export function isItemFree(
  itemId: string,
  start: string,
  end: string,
  bookings: Booking[],
  ignoreId?: string,
): boolean {
  return findConflict({ itemId, start, end }, bookings, ignoreId) === undefined;
}

/**
 * Checks a request against every rule. Call this right before saving,
 * with the freshest list of bookings.
 */
export function validateBooking(
  request: BookingRequest,
  bookings: Booking[],
  items: Item[],
  now: Date,
  ignoreId?: string,
): ValidationResult {
  const { start, end } = request;

  if (!isSlotKey(start) || !isSlotKey(end)) {
    return { ok: false, reason: "Pick-up and return must be on the hour." };
  }
  if (end <= start) {
    return { ok: false, reason: "The return must be after the pick-up." };
  }

  const startHour = parseSlotKey(start).hour;
  const endHour = parseSlotKey(end).hour;
  const outsideHours = (hour: number) => hour < OPEN_HOUR || hour > CLOSE_HOUR;
  if (outsideHours(startHour) || outsideHours(endHour)) {
    return {
      ok: false,
      reason: `Pick-up and return must be between ${OPEN_HOUR}:00 and ${CLOSE_HOUR}:00.`,
    };
  }

  if (hoursOf(end) - hoursOf(start) > MAX_DAYS * 24) {
    return { ok: false, reason: `A booking can be ${MAX_DAYS} days at most.` };
  }

  if (start <= nowSlotKey(now)) {
    return { ok: false, reason: "That time has already passed." };
  }

  const item = items.find((i) => i.id === request.itemId);
  if (!item) {
    return { ok: false, reason: "That item no longer exists." };
  }
  if (item.status !== "active") {
    return { ok: false, reason: "That item is out of service." };
  }

  const conflict = findConflict(request, bookings, ignoreId);
  if (conflict) {
    return {
      ok: false,
      reason: `Already booked from ${describeSlot(conflict.start)} to ${describeSlot(conflict.end)}.`,
      conflict,
    };
  }

  return { ok: true };
}

export type BookingPhase = "upcoming" | "active" | "past";

/** Whether a booking is yet to start, under way, or finished. */
export function bookingPhase(
  booking: Pick<Booking, "start" | "end">,
  now: Date,
): BookingPhase {
  const current = nowSlotKey(now);
  if (current < booking.start) return "upcoming";
  if (current < booking.end) return "active";
  return "past";
}

/** Calendar days between the pick-up date and the return date. */
export function nights(start: string, end: string): number {
  const days = (key: string) => hoursOf(toSlotKey(parseSlotKey(key).date, 0)) / 24;
  return days(end) - days(start);
}
