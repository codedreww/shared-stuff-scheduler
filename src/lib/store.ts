// Storage layer. The only file that touches localStorage.

import { createSeedState } from "@/data/seed";
import { bookingPhase, validateBooking } from "@/lib/booking";
import type {
  Booking,
  BookingRequest,
  Category,
  Item,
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
  | { ok: false; state: AppState; reason: string };

/** The fields of an item that the admin fills in. */
export type ItemInput = Omit<Item, "id">;

/** Exported so the UI can listen for changes made in another tab. */
export const STORAGE_KEY = "shared-stuff-scheduler:v2";
export const SESSION_KEY = "shared-stuff-scheduler:session";
/** Ids of the people who have dismissed the "how to book" hint on Browse. */
export const HINT_KEY = "shared-stuff-scheduler:browse-hint-dismissed";

/** Used only when localStorage is unavailable (e.g. some private windows). */
let memoryFallback: AppState | null = null;
let memorySession: string | null = null;
let memoryHintDismissed: string[] = [];

function read(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryFallback;
    const parsed = JSON.parse(raw);
    if (
      Array.isArray(parsed?.users) &&
      Array.isArray(parsed?.categories) &&
      Array.isArray(parsed?.items) &&
      Array.isArray(parsed?.bookings)
    ) {
      return parsed as AppState;
    }
    return null; // Saved data is damaged: fall back to the seed.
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
  }
}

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
  memoryHintDismissed = [];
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

function readHintDismissed(): string[] {
  try {
    const raw = localStorage.getItem(HINT_KEY);
    if (!raw) return memoryHintDismissed;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return memoryHintDismissed;
  }
}

/** True once this person has closed the Browse hint or made a booking. */
export function isBrowseHintDismissed(userId: string): boolean {
  return readHintDismissed().includes(userId);
}

/** Stops showing the Browse hint to this person. */
export function dismissBrowseHint(userId: string): void {
  const ids = readHintDismissed();
  if (ids.includes(userId)) return;
  memoryHintDismissed = [...ids, userId];
  try {
    localStorage.setItem(HINT_KEY, JSON.stringify(memoryHintDismissed));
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

/** Saves a booking if it passes every rule in booking.ts. */
export function addBooking(request: BookingRequest): StoreResult<Booking> {
  const state = loadState();

  const check = validateBooking(request, state.bookings, state.items, new Date());
  if (!check.ok) return fail(state, check.reason);

  const booking: Booking = { ...request, id: crypto.randomUUID() };
  const next = { ...state, bookings: [...state.bookings, booking] };
  write(next);
  return succeed<Booking>(next, booking);
}

/** Changes the item or times of a booking. Owner only, and only before it starts. */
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
  if (bookingPhase(existing, now) !== "upcoming") {
    return fail(
      state,
      "A booking that has started can't be changed. Cancel it instead.",
    );
  }

  const updated: Booking = { ...existing, ...changes };
  const check = validateBooking(updated, state.bookings, state.items, now, bookingId);
  if (!check.ok) return fail(state, check.reason);

  const next = {
    ...state,
    bookings: state.bookings.map((b) => (b.id === bookingId ? updated : b)),
  };
  write(next);
  return succeed<Booking>(next, updated);
}

/** Removes a booking. Its owner or any admin can cancel it. */
export function cancelBooking(bookingId: string, actorId: string): StoreResult {
  const state = loadState();

  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return fail(state, "That booking no longer exists.");
  if (booking.userId !== actorId && !isAdmin(state, actorId)) {
    return fail(state, "You can only change your own bookings.");
  }

  const next = {
    ...state,
    bookings: state.bookings.filter((b) => b.id !== bookingId),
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
  return null;
}

/** Adds an item to the catalogue. Admin only. */
export function addItem(input: ItemInput, actorId: string): StoreResult<Item> {
  const state = loadState();
  if (!isAdmin(state, actorId)) return fail(state, NOT_ADMIN);

  const clean = { ...input, name: input.name.trim(), code: input.code.trim() };
  const problem = checkItem(state, clean);
  if (problem) return fail(state, problem);

  const item: Item = { ...clean, id: crypto.randomUUID() };
  const next = { ...state, items: [...state.items, item] };
  write(next);
  return succeed<Item>(next, item);
}

/** Edits an item. Admin only. Existing bookings are left as they are. */
export function updateItem(
  itemId: string,
  changes: Partial<ItemInput>,
  actorId: string,
): StoreResult<Item> {
  const state = loadState();
  if (!isAdmin(state, actorId)) return fail(state, NOT_ADMIN);

  const existing = state.items.find((i) => i.id === itemId);
  if (!existing) return fail(state, "That item no longer exists.");

  const merged: Item = { ...existing, ...changes };
  merged.name = merged.name.trim();
  merged.code = merged.code.trim();
  const problem = checkItem(state, merged, itemId);
  if (problem) return fail(state, problem);

  const next = {
    ...state,
    items: state.items.map((i) => (i.id === itemId ? merged : i)),
  };
  write(next);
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
