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
  /** A small JPEG as a data URL ("data:image/jpeg;base64,…"), resized before saving. */
  photo?: string;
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
  | {
      ok: false;
      reason: string;
      /** The other booking the request clashes with. */
      conflict?: Booking;
      /** Your own booking on this item that the request runs straight on from or into. */
      adjoining?: Booking;
    };

/** Why a request that touches one of your own bookings on the same item is refused. */
export const ADJOINING_REASON =
  "You already have this item right before or after. Extend that booking instead.";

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
 * The same person's booking on the same item that ends exactly when the
 * request starts, or starts exactly when it ends: two loans that would run
 * straight into each other and should be one. Pass `ignoreId` when editing.
 *
 * Past bookings never match a valid request: a request starts in the future,
 * so a booking ending at that moment has not ended yet.
 */
export function findAdjoiningOwn(
  request: BookingRequest,
  bookings: Booking[],
  ignoreId?: string,
): Booking | undefined {
  return bookings.find(
    (b) =>
      b.id !== ignoreId &&
      b.userId === request.userId &&
      b.itemId === request.itemId &&
      (b.end === request.start || b.start === request.end),
  );
}

/**
 * The range that covers both your existing booking and a request that runs
 * on from it: earliest pick-up to latest return. A booking that is already
 * out keeps its pick-up, since that can no longer change.
 */
export function mergedRange(
  existing: Pick<Booking, "start" | "end">,
  request: Pick<Booking, "start" | "end">,
  now: Date,
): { start: string; end: string } {
  const started = bookingPhase(existing, now) !== "upcoming";
  const start = started || existing.start <= request.start ? existing.start : request.start;
  const end = existing.end >= request.end ? existing.end : request.end;
  return { start, end };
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
  return checkRules(request, bookings, items, now, ignoreId, false);
}

/**
 * Checks a new return for a booking that is already out. The pick-up stays
 * as it was (it is in the past, which is fine here); the new return must be
 * later than now, and every other rule still applies to the whole loan.
 */
export function validateReturnChange(
  existing: Booking,
  end: string,
  bookings: Booking[],
  items: Item[],
  now: Date,
): ValidationResult {
  return checkRules({ ...existing, end }, bookings, items, now, existing.id, true);
}

function checkRules(
  request: BookingRequest,
  bookings: Booking[],
  items: Item[],
  now: Date,
  ignoreId: string | undefined,
  started: boolean,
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

  if (started ? end <= nowSlotKey(now) : start <= nowSlotKey(now)) {
    return {
      ok: false,
      reason: started ? "The return must be later than now." : "That time has already passed.",
    };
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

  const adjoining = findAdjoiningOwn(request, bookings, ignoreId);
  if (adjoining) return { ok: false, reason: ADJOINING_REASON, adjoining };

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

/** The booking under way on an item right now, if any. */
export function currentBooking(
  itemId: string,
  bookings: Booking[],
  now: Date,
): Booking | undefined {
  return bookings.find((b) => b.itemId === itemId && bookingPhase(b, now) === "active");
}

/** The soonest booking on an item that has not started yet, if any. */
export function nextBooking(
  itemId: string,
  bookings: Booking[],
  now: Date,
): Booking | undefined {
  let soonest: Booking | undefined;
  for (const b of bookings) {
    if (b.itemId !== itemId || bookingPhase(b, now) !== "upcoming") continue;
    if (!soonest || b.start < soonest.start) soonest = b;
  }
  return soonest;
}

/**
 * Other active items in the same category as the requested one that are free
 * for the whole requested range, in catalogue order, at most `limit` of them.
 */
export function freeAlternatives(
  request: Span,
  items: Item[],
  bookings: Booking[],
  ignoreId?: string,
  limit = 3,
): Item[] {
  const wanted = items.find((i) => i.id === request.itemId);
  if (!wanted) return [];
  return items
    .filter(
      (i) =>
        i.id !== wanted.id &&
        i.categoryId === wanted.categoryId &&
        i.status === "active" &&
        isItemFree(i.id, request.start, request.end, bookings, ignoreId),
    )
    .slice(0, limit);
}

/** A slot key moved by a whole number of hours, ignoring daylight saving. */
export function addHours(key: string, hours: number): string {
  const d = new Date((hoursOf(key) + hours) * 3_600_000);
  return toSlotKey(d.toISOString().slice(0, 10), d.getUTCHours());
}

/**
 * The earliest hour on `date` that can still be booked as a pick-up:
 * desk hours only, and not an hour that has already begun. Null when none.
 */
export function firstBookableHour(date: string, now: Date): number | null {
  const today = toDateKey(now);
  if (date < today) return null;
  if (date > today) return OPEN_HOUR;
  const hour = Math.max(now.getHours() + 1, OPEN_HOUR);
  return hour > CLOSE_HOUR ? null : hour;
}

/**
 * The return that keeps a booking the same length when its pick-up moves to
 * `nextStart`, nudged into desk hours (and always after the new pick-up).
 */
export function keepDuration(prevStart: string, prevEnd: string, nextStart: string): string {
  const length = hoursOf(prevEnd) - hoursOf(prevStart);
  const end = addHours(nextStart, length > 0 ? length : 1);
  const { date, hour } = parseSlotKey(end);
  if (hour < OPEN_HOUR) return toSlotKey(date, OPEN_HOUR);
  if (hour > CLOSE_HOUR) {
    const closing = toSlotKey(date, CLOSE_HOUR);
    if (closing > nextStart) return closing;
    return toSlotKey(parseSlotKey(addHours(closing, 24)).date, OPEN_HOUR);
  }
  return end;
}
