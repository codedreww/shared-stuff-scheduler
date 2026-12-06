// Storage layer. The only file that touches localStorage.

import { createSeedState } from "@/data/seed";
import { bookingPhase, nowSlotKey, validateBooking, validateReturnChange } from "@/lib/booking";
import { isPhotoDataUrl } from "@/lib/photo";
import type {
  Booking,
  BookingRequest,
  Category,
  CategoryColor,
  CategoryIcon,
  Item,
  ItemStatus,
  Role,
  User,
} from "@/lib/booking";

/** Everything that can change. */
export type AppState = {
  users: User[];
  categories: Category[];
  items: Item[];
  bookings: Booking[];
};

/** Success carries `value` when the operation produces one (T given). */
export type StoreResult<T = undefined> =
  | ({ ok: true; state: AppState } & (T extends undefined ? {} : { value: T }))
  | {
      ok: false;
      state: AppState;
      reason: string;
      /** Set when refused because it runs on from your own booking, which should be extended instead. */
      adjoining?: Booking;
    };

/** The fields of an item that the admin fills in. */
export type ItemInput = Omit<Item, "id">;

/** Exported so the UI can listen for changes made in another tab. */
export const STORAGE_KEY = "shared-stuff-scheduler:v2";
export const SESSION_KEY = "shared-stuff-scheduler:session";
/** Ids of the people who have dismissed the "how to book" hint on Browse. */
export const HINT_KEY = "shared-stuff-scheduler:browse-hint-dismissed";

/** Used when localStorage is unavailable (e.g. some private windows) or full. */
let memoryFallback: AppState | null = null;
let memorySession: string | null = null;
let memoryHintDismissed = false;
/**
 * Set once a save fails. From then on the memory copy is the truth, so a
 * booking that could not be saved still blocks the same slot.
 */
let saveFailed = false;

// Every allowed value of each union, so a typo in saved data is caught.
// Typed as Records so adding a value to the union without listing it here fails to compile.
const ROLES: Record<Role, true> = { employee: true, admin: true };
const STATUSES: Record<ItemStatus, true> = { active: true, out_of_service: true };
const ICONS: Record<CategoryIcon, true> = {
  car: true,
  projector: true,
  satellite: true,
  box: true,
  laptop: true,
  camera: true,
  wrench: true,
};
const COLORS: Record<CategoryColor, true> = {
  blue: true,
  violet: true,
  orange: true,
  pink: true,
  green: true,
};

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null;
}

/** True when every named field of `row` is a string. */
function hasStrings(row: Row, fields: string[]): boolean {
  return fields.every((f) => typeof row[f] === "string");
}

/** True when `value` is one of the keys of `allowed`. */
function isOneOf(value: unknown, allowed: Record<string, true>): boolean {
  return typeof value === "string" && Object.hasOwn(allowed, value);
}

function isUser(u: unknown): u is User {
  return isRow(u) && hasStrings(u, ["id", "name"]) && isOneOf(u.role, ROLES);
}

function isCategory(c: unknown): c is Category {
  return (
    isRow(c) &&
    hasStrings(c, ["id", "name"]) &&
    isOneOf(c.icon, ICONS) &&
    isOneOf(c.color, COLORS)
  );
}

function isItem(i: unknown): i is Item {
  return (
    isRow(i) &&
    hasStrings(i, ["id", "code", "name", "categoryId", "description", "location"]) &&
    isOneOf(i.status, STATUSES) &&
    (i.photo === undefined || isPhotoDataUrl(i.photo))
  );
}

function isBooking(b: unknown): b is Booking {
  return isRow(b) && hasStrings(b, ["id", "itemId", "userId", "start", "end"]);
}

/**
 * The state in parsed saved data, or null when it is damaged. A malformed
 * booking is dropped on its own; a malformed user, category or item, or no
 * users at all, means the whole save is unusable.
 */
function toState(parsed: unknown): AppState | null {
  if (!isRow(parsed)) return null;
  const { users, categories, items, bookings } = parsed;
  if (
    !Array.isArray(users) ||
    !Array.isArray(categories) ||
    !Array.isArray(items) ||
    !Array.isArray(bookings)
  ) {
    return null;
  }
  if (
    users.length === 0 ||
    !users.every(isUser) ||
    !categories.every(isCategory) ||
    !items.every(isItem)
  ) {
    return null;
  }
  return { users, categories, items, bookings: bookings.filter(isBooking) };
}

function read(): AppState | null {
  if (saveFailed) return memoryFallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryFallback;
    return toState(JSON.parse(raw)); // Null when damaged: fall back to the seed.
  } catch {
    return memoryFallback;
  }
}

function write(state: AppState): void {
  memoryFallback = state;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage is blocked or full. The app keeps working from memoryFallback.
    saveFailed = true;
  }
}

/**
 * Saves only if localStorage takes it, and leaves everything as it was
 * otherwise. Used for photos: they are what fills storage, so a photo that
 * does not fit is refused rather than kept in memory, where it would vanish
 * on the next reload.
 */
function writeOrRefuse(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return false;
  }
  memoryFallback = state;
  return true;
}

export const PHOTO_TOO_LARGE = "That photo is too large to save in this browser. Try a smaller one.";

/** The saved state. Seeds the example data the first time the app is opened. */
export function loadState(): AppState {
  const saved = read();
  if (saved) return saved;

  const seeded = createSeedState(new Date());
  write(seeded);
  return seeded;
}

/** Throws away all changes and restores the example data. */
export function resetState(): AppState {
  const seeded = createSeedState(new Date());
  write(seeded);
  // A fresh demo shows the first-run hint again.
  memoryHintDismissed = false;
  try {
    localStorage.removeItem(HINT_KEY);
  } catch {
    // Storage is blocked; the in-memory list was cleared above.
  }
  return seeded;
}

/** The id of the person using the app, or null before they pick one. */
export function getSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY) ?? memorySession;
  } catch {
    return memorySession;
  }
}

/** Remembers who is using the app. Pass null to sign out. */
export function setSessionUserId(userId: string | null): void {
  memorySession = userId;
  try {
    if (userId === null) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, userId);
  } catch {
    // Storage is blocked. The session lasts until the page is closed.
  }
}

/**
 * True once anyone using this browser has closed the Browse hint or made a
 * booking. Kept apart from the session, so signing out doesn't bring it back.
 */
export function isBrowseHintDismissed(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null || memoryHintDismissed;
  } catch {
    return memoryHintDismissed;
  }
}

/** Stops showing the Browse hint in this browser. */
export function dismissBrowseHint(): void {
  memoryHintDismissed = true;
  try {
    localStorage.setItem(HINT_KEY, "1");
  } catch {
    // Storage is blocked. The hint stays hidden until the page is closed.
  }
}

function fail(state: AppState, reason: string) {
  return { ok: false as const, state, reason };
}

/** Builds a success result. The cast is safe: T decides whether `value` exists. */
function succeed<T = undefined>(
  state: AppState,
  ...rest: T extends undefined ? [] : [value: T]
): StoreResult<T> {
  return { ok: true, state, ...(rest.length ? { value: rest[0] } : {}) } as StoreResult<T>;
}

function isAdmin(state: AppState, userId: string): boolean {
  return state.users.find((u) => u.id === userId)?.role === "admin";
}

const NOT_ADMIN = "Only an admin can manage items.";

/** Admins can cancel anyone's booking, so they can't also compete for items. */
export const ADMIN_CANNOT_BOOK = "Admins manage bookings and can't book items themselves.";

export const ITEM_OUT_NOW =
  "This item is out with someone right now. Mark it out of service once it's back.";

/** Saves a booking if it passes every rule in booking.ts. Employees only. */
export function addBooking(request: BookingRequest): StoreResult<Booking> {
  const state = loadState();

  if (!state.users.some((u) => u.id === request.userId)) {
    return fail(state, "That person no longer exists.");
  }
  if (isAdmin(state, request.userId)) return fail(state, ADMIN_CANNOT_BOOK);
  const check = validateBooking(request, state.bookings, state.items, new Date());
  if (!check.ok) return { ...fail(state, check.reason), adjoining: check.adjoining };

  const booking: Booking = { ...request, id: crypto.randomUUID() };
  const next = { ...state, bookings: [...state.bookings, booking] };
  write(next);
  return succeed<Booking>(next, booking);
}

export const PICKED_UP =
  "This booking has already been picked up, so only the return can change.";

/**
 * Changes a booking. Owner only. Before pick-up, the item and both times can
 * change; once it is out, only the return can, and it must stay later than
 * now. A booking that has ended can't be changed.
 */
export function updateBooking(
  bookingId: string,
  actorId: string,
  changes: Pick<Booking, "itemId" | "start" | "end">,
): StoreResult<Booking> {
  const state = loadState();
  const now = new Date();

  const existing = state.bookings.find((b) => b.id === bookingId);
  if (!existing) return fail(state, "That booking no longer exists.");
  if (existing.userId !== actorId) {
    return fail(state, "You can only change your own bookings.");
  }
  // A booking an admin still holds from before this rule can only be cancelled.
  if (isAdmin(state, actorId)) return fail(state, ADMIN_CANNOT_BOOK);
  const phase = bookingPhase(existing, now);
  if (phase === "past") return fail(state, "A booking that has ended can't be changed.");
  if (phase === "active" && (changes.itemId !== existing.itemId || changes.start !== existing.start)) {
    return fail(state, PICKED_UP);
  }

  const updated: Booking = { ...existing, ...changes };
  const check =
    phase === "active"
      ? validateReturnChange(existing, changes.end, state.bookings, state.items, now)
      : validateBooking(updated, state.bookings, state.items, now, bookingId);
  if (!check.ok) return { ...fail(state, check.reason), adjoining: check.adjoining };

  const next = {
    ...state,
    bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
  };
  write(next);
  return succeed<Booking>(next, updated);
}

/** Removes a booking that has not ended. Its owner or any admin can cancel it. */
export function cancelBooking(bookingId: string, actorId: string): StoreResult {
  const state = loadState();

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return fail(state, "That booking no longer exists.");
  if (booking.userId !== actorId && !isAdmin(state, actorId)) {
    return fail(state, "You can only change your own bookings.");
  }
  if (bookingPhase(booking, new Date()) === "past") {
    return fail(state, "A booking that has ended can't be cancelled.");
  }

  const next = {
    ...state,
    bookings: state.bookings.filter((b) => b.id !== bookingId),
  };
  write(next);
  return succeed(next);
}

/**
 * Ends a booking that is out, as of the current hour: the item is back early
 * and free for others. Its owner or any admin can do it. Bookings run on the
 * hour, so one returned in the hour it was picked up is removed instead.
 */
export function returnBooking(bookingId: string, actorId: string): StoreResult {
  const state = loadState();
  const now = new Date();

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return fail(state, "That booking no longer exists.");
  if (booking.userId !== actorId && !isAdmin(state, actorId)) {
    return fail(state, "You can only change your own bookings.");
  }
  if (bookingPhase(booking, now) !== "active") {
    return fail(state, "Only something that is out now can be returned.");
  }

  const end = nowSlotKey(now);
  const next = {
    ...state,
    bookings:
      end <= booking.start
        ? state.bookings.filter((b) => b.id !== bookingId)
        : state.bookings.map((b) => (b.id === bookingId ? { ...b, end } : b)),
  };
  write(next);
  return succeed(next);
}

/**
 * Checks the text fields and category of an item, returning a message if
 * something is wrong. `ownId` lets an item keep its own code when edited.
 */
function checkItem(state: AppState, item: ItemInput, ownId?: string): string | null {
  if (!item.name) return "Enter a name.";
  if (!item.code) return "Enter a code.";
  const taken = state.items.some(
    (i) => i.id !== ownId && i.code.toLowerCase() === item.code.toLowerCase(),
  );
  if (taken) return "That code is already used by another item.";
  if (!state.categories.some((c) => c.id === item.categoryId)) {
    return "Choose a category.";
  }
  if (item.photo !== undefined && !isPhotoDataUrl(item.photo)) {
    return "That photo can't be used. Choose another.";
  }
  return null;
}

/** Drops a `photo: undefined` key, so "no photo" is always stored the same way. */
function withoutEmptyPhoto(item: Item): Item {
  if (item.photo !== undefined) return item;
  const { photo: _photo, ...rest } = item;
  return rest;
}

/** Adds an item to the catalogue. Admin only. */
export function addItem(input: ItemInput, actorId: string): StoreResult<Item> {
  const state = loadState();
  if (!isAdmin(state, actorId)) return fail(state, NOT_ADMIN);

  const clean = { ...input, name: input.name.trim(), code: input.code.trim() };
  const problem = checkItem(state, clean);
  if (problem) return fail(state, problem);

  const item: Item = withoutEmptyPhoto({ ...clean, id: crypto.randomUUID() });
  const next = { ...state, items: [...state.items, item] };
  if (item.photo !== undefined) {
    if (!writeOrRefuse(next)) return fail(state, PHOTO_TOO_LARGE);
  } else {
    write(next);
  }
  return succeed<Item>(next, item);
}

/**
 * Edits an item. Admin only. Existing bookings are left as they are. An item
 * that is out with someone can't be taken out of service until it is back.
 */
export function updateItem(
  itemId: string,
  changes: Partial<ItemInput>,
  actorId: string,
): StoreResult<Item> {
  const state = loadState();
  if (!isAdmin(state, actorId)) return fail(state, NOT_ADMIN);

  const existing = state.items.find((i) => i.id === itemId);
  if (!existing) return fail(state, "That item no longer exists.");

  if (changes.status === "out_of_service" && existing.status === "active") {
    const now = new Date();
    const out = state.bookings.some((b) => b.itemId === itemId && bookingPhase(b, now) === "active");
    if (out) return fail(state, ITEM_OUT_NOW);
  }

  const merged: Item = withoutEmptyPhoto({ ...existing, ...changes });
  merged.name = merged.name.trim();
  merged.code = merged.code.trim();
  const problem = checkItem(state, merged, itemId);
  if (problem) return fail(state, problem);

  const next = {
    ...state,
    items: state.items.map((i) => (i.id === itemId ? merged : i)),
  };
  // A new or replaced photo must really fit in storage; anything else
  // (including removing a photo) saves as usual.
  const newPhoto = changes.photo !== undefined && changes.photo !== existing.photo;
  if (newPhoto) {
    if (!writeOrRefuse(next)) return fail(state, PHOTO_TOO_LARGE);
  } else {
    write(next);
  }
  return succeed<Item>(next, merged);
}

/**
 * Deletes an item and its past bookings. Refused while any booking is
 * upcoming or active; the admin cancels them first, or keeps the item out
 * of service.
 */
export function deleteItem(itemId: string, actorId: string): StoreResult {
  const state = loadState();
  if (!isAdmin(state, actorId)) return fail(state, NOT_ADMIN);
  if (!state.items.some((i) => i.id === itemId)) {
    return fail(state, "That item no longer exists.");
  }

  const now = new Date();
  const live = state.bookings.some(
    (b) => b.itemId === itemId && bookingPhase(b, now) !== "past",
  );
  if (live) {
    return fail(
      state,
      "This item still has bookings. Cancel them first, or keep it out of service.",
    );
  }

  const next = {
    ...state,
    items: state.items.filter((i) => i.id !== itemId),
    bookings: state.bookings.filter((b) => b.itemId !== itemId),
  };
  write(next);
  return succeed(next);
}

/** Adds an item category. Admin only. */
export function addCategory(
  input: Omit<Category, "id">,
  actorId: string,
): StoreResult<Category> {
  const state = loadState();
  if (!isAdmin(state, actorId)) return fail(state, NOT_ADMIN);

  const name = input.name.trim();
  if (!name) return fail(state, "Enter a name.");
  const taken = state.categories.some(
    (c) => c.name.toLowerCase() === name.toLowerCase(),
  );
  if (taken) return fail(state, `"${name}" is already a category.`);

  const category: Category = { ...input, name, id: crypto.randomUUID() };
  const next = { ...state, categories: [...state.categories, category] };
  write(next);
  return succeed<Category>(next, category);
}
