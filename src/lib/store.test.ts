import { addDays } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSeedState } from "@/data/seed";
import { ADJOINING_REASON, findAdjoiningOwn, findConflict, toDateKey, toSlotKey } from "@/lib/booking";
import {
  ADMIN_CANNOT_BOOK,
  ITEM_OUT_NOW,
  addBooking,
  addCategory,
  addItem,
  cancelBooking,
  PICKED_UP,
  deleteItem,
  dismissBrowseHint,
  getSessionUserId,
  isBrowseHintDismissed,
  loadState,
  resetState,
  returnBooking,
  setSessionUserId,
  updateBooking,
  updateItem,
} from "@/lib/store";

const ADMIN = "u1";
const MARY = "u2";
const STEVEN = "u3";

/** A slot key `days` from today at `hour`, so tests are always in the future. */
function slot(days: number, hour: number): string {
  return toSlotKey(toDateKey(addDays(new Date(), days)), hour);
}

/** A request on S-04 far enough ahead to be free in the seed. */
function farRequest(userId = MARY) {
  return { itemId: "s-04", userId, start: slot(12, 9), end: slot(13, 9) };
}

beforeEach(() => {
  resetState();
});

describe("seed data", () => {
  it("has no conflicts and valid references", () => {
    const { users, items, bookings } = createSeedState(new Date());
    for (const b of bookings) {
      expect(users.some((u) => u.id === b.userId)).toBe(true);
      expect(items.some((i) => i.id === b.itemId)).toBe(true);
      expect(findConflict(b, bookings, b.id)).toBeUndefined();
      expect(findAdjoiningOwn(b, bookings, b.id)).toBeUndefined();
    }
  });

  it("books nothing for the admin", () => {
    const { users, bookings } = createSeedState(new Date());
    const admins = users.filter((u) => u.role === "admin").map((u) => u.id);
    expect(bookings.some((b) => admins.includes(b.userId))).toBe(false);
  });

  it("books nothing on the out-of-service item", () => {
    const { bookings } = createSeedState(new Date());
    expect(bookings.some((b) => b.itemId === "p-02")).toBe(false);
  });
});

describe("addBooking", () => {
  it("saves a booking, then refuses the same request again", () => {
    const first = addBooking(farRequest());
    expect(first.ok).toBe(true);
    if (first.ok) expect(first.value.userId).toBe(MARY);

    const second = addBooking(farRequest());
    expect(second.ok).toBe(false);
  });

  it("refuses an admin, who can cancel other people's bookings", () => {
    expect(addBooking(farRequest(ADMIN))).toMatchObject({ ok: false, reason: ADMIN_CANNOT_BOOK });
    expect(loadState().bookings.some((b) => b.userId === ADMIN)).toBe(false);
  });

  it("refuses someone who no longer exists", () => {
    expect(addBooking(farRequest("gone"))).toMatchObject({
      ok: false,
      reason: "That person no longer exists.",
    });
  });
});

describe("updateBooking", () => {
  it("accepts the same times without clashing with itself", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    const { id, itemId, start, end } = added.value;
    expect(updateBooking(id, MARY, { itemId, start, end }).ok).toBe(true);
  });

  it("refuses someone who does not own the booking", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    const { id, itemId, start, end } = added.value;
    const result = updateBooking(id, STEVEN, { itemId, start, end });
    expect(result).toMatchObject({
      ok: false,
      reason: "You can only change your own bookings.",
    });
  });

  it("refuses to move the pick-up of a booking that is out", () => {
    // Seed booking 1 started yesterday at 09:00 and belongs to Mary.
    const seed = loadState().bookings.find((b) => b.id === "seed-1")!;
    const result = updateBooking(seed.id, MARY, { itemId: seed.itemId, start: slot(-1, 10), end: seed.end });
    expect(result).toMatchObject({ ok: false, reason: PICKED_UP });
    expect(updateBooking(seed.id, MARY, { itemId: "v-02", start: seed.start, end: seed.end })).toMatchObject({
      ok: false,
      reason: PICKED_UP,
    });
  });

  it("lets the owner change the return of a booking that is out", () => {
    const seed = loadState().bookings.find((b) => b.id === "seed-1")!;
    const result = updateBooking(seed.id, MARY, { itemId: seed.itemId, start: seed.start, end: slot(2, 17) });
    expect(result.ok).toBe(true);
    expect(loadState().bookings.find((b) => b.id === "seed-1")?.end).toBe(slot(2, 17));
  });

  it("still checks clashes when the return of a booking that is out moves", () => {
    // Steven has the van from day 3.
    const seed = loadState().bookings.find((b) => b.id === "seed-1")!;
    const result = updateBooking(seed.id, MARY, { itemId: seed.itemId, start: seed.start, end: slot(4, 9) });
    expect(result.ok).toBe(false);
  });

  it("refuses a booking that has ended", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(addDays(new Date(), 20));
      const { id, itemId, start, end } = added.value;
      expect(updateBooking(id, MARY, { itemId, start, end })).toMatchObject({
        ok: false,
        reason: "A booking that has ended can't be changed.",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a missing booking", () => {
    const result = updateBooking("nope", MARY, farRequest());
    expect(result).toMatchObject({
      ok: false,
      reason: "That booking no longer exists.",
    });
  });
});

describe("back-to-back bookings by the same person", () => {
  it("refuses one that starts when my booking ends, and names my booking", () => {
    const first = addBooking(farRequest());
    if (!first.ok) throw new Error("setup failed");
    const result = addBooking({ itemId: "s-04", userId: MARY, start: slot(13, 9), end: slot(13, 17) });
    expect(result).toMatchObject({ ok: false, reason: ADJOINING_REASON, adjoining: first.value });
  });

  it("refuses one that ends when my booking starts", () => {
    const first = addBooking(farRequest());
    if (!first.ok) throw new Error("setup failed");
    const result = addBooking({ itemId: "s-04", userId: MARY, start: slot(11, 9), end: slot(12, 9) });
    expect(result).toMatchObject({ ok: false, reason: ADJOINING_REASON, adjoining: first.value });
  });

  it("still lets someone else book straight after", () => {
    expect(addBooking(farRequest()).ok).toBe(true);
    expect(addBooking({ itemId: "s-04", userId: STEVEN, start: slot(13, 9), end: slot(13, 17) }).ok).toBe(true);
  });

  it("extends instead: the merged booking is saved as one", () => {
    const first = addBooking(farRequest());
    if (!first.ok) throw new Error("setup failed");
    const result = updateBooking(first.value.id, MARY, { itemId: "s-04", start: slot(12, 9), end: slot(13, 17) });
    expect(result.ok).toBe(true);
    expect(loadState().bookings.filter((b) => b.itemId === "s-04" && b.userId === MARY)).toHaveLength(1);
  });

  it("refuses an extension that would make the loan longer than 14 days", () => {
    const first = addBooking(farRequest()); // day 12 to day 13
    if (!first.ok) throw new Error("setup failed");
    // Alone, day 13 to day 27 is exactly 14 days, but it runs on from day 12.
    expect(addBooking({ itemId: "s-04", userId: MARY, start: slot(13, 9), end: slot(27, 9) })).toMatchObject({
      reason: ADJOINING_REASON,
    });
    const merged = updateBooking(first.value.id, MARY, { itemId: "s-04", start: slot(12, 9), end: slot(27, 9) });
    expect(merged).toMatchObject({ ok: false, reason: "A booking can be 14 days at most." });
  });

  it("refuses editing one booking so it runs straight on from another of mine", () => {
    const a = addBooking(farRequest()); // day 12 to day 13
    const b = addBooking({ itemId: "s-04", userId: MARY, start: slot(15, 9), end: slot(16, 9) });
    if (!a.ok || !b.ok) throw new Error("setup failed");
    const result = updateBooking(b.value.id, MARY, { itemId: "s-04", start: slot(13, 9), end: slot(14, 9) });
    expect(result).toMatchObject({ ok: false, reason: ADJOINING_REASON, adjoining: a.value });
  });
});

describe("cancelBooking", () => {
  it("lets an admin cancel someone else's booking", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    const result = cancelBooking(added.value.id, ADMIN);
    expect(result.ok).toBe(true);
    expect(loadState().bookings.some((b) => b.id === added.value.id)).toBe(false);
  });

  it("refuses another employee", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    expect(cancelBooking(added.value.id, STEVEN).ok).toBe(false);
  });

  it("refuses a booking that has ended, even for an admin", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(addDays(new Date(), 20));
      for (const actor of [MARY, ADMIN]) {
        expect(cancelBooking(added.value.id, actor)).toMatchObject({
          ok: false,
          reason: "A booking that has ended can't be cancelled.",
        });
      }
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("returnBooking", () => {
  /** Runs `fn` with the clock at `hour` o'clock (plus 20 minutes), `days` from today. */
  function at(days: number, hour: number, fn: () => void) {
    const when = addDays(new Date(), days);
    when.setHours(hour, 20, 0, 0);
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(when);
      fn();
    } finally {
      vi.useRealTimers();
    }
  }

  it("ends a booking that is out at the current hour and frees the item", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    at(12, 14, () => {
      expect(returnBooking(added.value.id, MARY).ok).toBe(true);
      const saved = loadState().bookings.find((b) => b.id === added.value.id);
      expect(saved).toMatchObject({ start: added.value.start, end: toSlotKey(toDateKey(new Date()), 14) });
      // Someone else can take it for the rest of the day.
      const next = addBooking({ ...farRequest(STEVEN), start: toSlotKey(toDateKey(new Date()), 15) });
      expect(next.ok).toBe(true);
    });
  });

  it("removes a booking returned in the hour it was picked up", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    at(12, 9, () => {
      expect(returnBooking(added.value.id, MARY).ok).toBe(true);
      expect(loadState().bookings.some((b) => b.id === added.value.id)).toBe(false);
    });
  });

  it("lets an admin mark it returned, but not another employee", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    at(12, 14, () => {
      expect(returnBooking(added.value.id, STEVEN).ok).toBe(false);
      expect(returnBooking(added.value.id, ADMIN).ok).toBe(true);
    });
  });

  it("refuses a booking that has not been picked up", () => {
    const added = addBooking(farRequest());
    if (!added.ok) throw new Error("setup failed");
    expect(returnBooking(added.value.id, MARY).ok).toBe(false);
  });
});

describe("items", () => {
  const input = {
    code: " L-01 ",
    name: " Dell XPS ",
    categoryId: "vehicles",
    description: "Laptop",
    location: "Desk 2",
    status: "active" as const,
  };

  it("refuses an employee", () => {
    expect(addItem(input, MARY)).toMatchObject({
      ok: false,
      reason: "Only an admin can manage items.",
    });
  });

  it("trims name and code when an admin adds an item", () => {
    const result = addItem(input, ADMIN);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.code).toBe("L-01");
      expect(result.value.name).toBe("Dell XPS");
    }
  });

  it("refuses a duplicate code, ignoring case", () => {
    expect(addItem({ ...input, code: "v-01" }, ADMIN)).toMatchObject({
      ok: false,
      reason: "That code is already used by another item.",
    });
  });

  it("refuses an empty name or code", () => {
    expect(addItem({ ...input, name: "  " }, ADMIN)).toMatchObject({
      reason: "Enter a name.",
    });
    expect(addItem({ ...input, code: "" }, ADMIN)).toMatchObject({
      reason: "Enter a code.",
    });
  });

  it("refuses deleting an item that has an upcoming booking", () => {
    const added = addBooking(farRequest());
    expect(added.ok).toBe(true);
    expect(deleteItem("s-04", ADMIN)).toMatchObject({
      ok: false,
      reason: "This item still has bookings. Cancel them first, or keep it out of service.",
    });
  });

  it("refuses deleting an out-of-service item that still has a booking", () => {
    expect(addBooking(farRequest()).ok).toBe(true);
    expect(updateItem("s-04", { status: "out_of_service" }, ADMIN).ok).toBe(true);
    expect(deleteItem("s-04", ADMIN)).toMatchObject({
      ok: false,
      reason: "This item still has bookings. Cancel them first, or keep it out of service.",
    });
  });

  it("can't go out of service while it is out with someone", () => {
    // V-01 is out now in the seed (seed-1).
    expect(updateItem("v-01", { status: "out_of_service" }, ADMIN)).toMatchObject({
      ok: false,
      reason: ITEM_OUT_NOW,
    });
    expect(loadState().items.find((i) => i.id === "v-01")?.status).toBe("active");
    // Other edits still go through, and so does an item that is only booked ahead.
    expect(updateItem("v-01", { location: "Bay 9" }, ADMIN).ok).toBe(true);
    expect(updateItem("v-02", { status: "out_of_service" }, ADMIN).ok).toBe(true);
  });

  it("deletes an item with no live bookings", () => {
    // P-02 has none.
    expect(deleteItem("p-02", ADMIN).ok).toBe(true);
    expect(loadState().items.some((i) => i.id === "p-02")).toBe(false);
  });
});

describe("addCategory", () => {
  it("is admin only", () => {
    const category = { name: "Laptops", icon: "laptop" as const, color: "green" as const };
    expect(addCategory(category, MARY).ok).toBe(false);
    const result = addCategory(category, ADMIN);
    expect(result.ok).toBe(true);
  });
});

describe("session", () => {
  it("stores and clears the signed-in user", () => {
    expect(getSessionUserId()).toBeNull();
    setSessionUserId(MARY);
    expect(getSessionUserId()).toBe(MARY);
    setSessionUserId(null);
    expect(getSessionUserId()).toBeNull();
  });
});

describe("browse hint", () => {
  it("stays hidden for everyone in this browser, through sign-out, until a reset", () => {
    expect(isBrowseHintDismissed()).toBe(false);
    setSessionUserId(MARY);
    dismissBrowseHint();
    setSessionUserId(null);
    setSessionUserId(STEVEN);
    expect(isBrowseHintDismissed()).toBe(true);
    resetState();
    expect(isBrowseHintDismissed()).toBe(false);
  });
});

/** Replaces localStorage with a Map holding `saved` under the :v2 key. */
function stubStorage(saved: string | null, setItem?: () => void) {
  const data = new Map<string, string>();
  if (saved !== null) data.set("shared-stuff-scheduler:v2", saved);
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: setItem ?? ((k: string, v: string) => void data.set(k, v)),
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}

/** A fresh copy of the store, so no memory copy is left from other tests. */
async function freshStore() {
  vi.resetModules();
  return import("@/lib/store");
}

describe("storage full", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps working from memory when saving fails", async () => {
    stubStorage(JSON.stringify(createSeedState(new Date())), () => {
      throw new Error("QuotaExceededError");
    });
    const fresh = await freshStore();

    const first = fresh.addBooking(farRequest());
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(fresh.addBooking(farRequest()).ok).toBe(false);
    expect(fresh.loadState().bookings.some((b) => b.id === first.value.id)).toBe(true);
  });
});

describe("damaged data", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("re-seeds when there are no users", async () => {
    stubStorage('{"users":[],"categories":[],"items":[],"bookings":[null]}');
    const fresh = await freshStore();
    const state = fresh.loadState();
    expect(state.users.length).toBeGreaterThan(0);
    expect(state.items.length).toBeGreaterThan(0);
    expect(state.bookings.every((b) => b !== null)).toBe(true);
  });

  it("re-seeds when an item is malformed", async () => {
    const saved = createSeedState(new Date());
    const items = [...saved.items, { id: "x", status: "broken" }];
    stubStorage(JSON.stringify({ ...saved, items }));
    const fresh = await freshStore();
    expect(fresh.loadState().items.some((i) => i.id === "x")).toBe(false);
  });

  it("drops a malformed booking and keeps the rest", async () => {
    const saved = createSeedState(new Date());
    stubStorage(JSON.stringify({ ...saved, bookings: [...saved.bookings, null] }));
    const fresh = await freshStore();
    expect(fresh.loadState().bookings).toEqual(saved.bookings);
  });
});

describe("old data", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("ignores a :v1 entry and seeds fresh :v2 state", async () => {
    const data = new Map<string, string>([
      ["shared-stuff-scheduler:v1", JSON.stringify({ users: [], bookings: [] })],
    ]);
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    });

    // A fresh copy of the store, so no memory fallback is left from other tests.
    vi.resetModules();
    const fresh = await import("@/lib/store");
    const state = fresh.loadState();
    expect(state.items.length).toBeGreaterThan(0);
    expect(data.has("shared-stuff-scheduler:v2")).toBe(true);
  });
});

describe("item photos", () => {
  afterEach(() => vi.unstubAllGlobals());

  const PHOTO = "data:image/jpeg;base64,QUJD";
  const SEED_PHOTO = "/items/ford-f150.jpg";

  it("saves, replaces and removes a photo", async () => {
    const data = stubStorage(JSON.stringify(createSeedState(new Date())));
    const fresh = await freshStore();
    const other = "data:image/png;base64,QUI=";

    expect(fresh.updateItem("v-01", { photo: PHOTO }, ADMIN).ok).toBe(true);
    expect(data.get("shared-stuff-scheduler:v2")).toContain(PHOTO);
    expect(fresh.updateItem("v-01", { photo: other }, ADMIN).ok).toBe(true);
    expect(fresh.loadState().items.find((i) => i.id === "v-01")?.photo).toBe(other);

    expect(fresh.updateItem("v-01", { photo: undefined }, ADMIN).ok).toBe(true);
    const saved = fresh.loadState().items.find((i) => i.id === "v-01")!;
    expect("photo" in saved).toBe(false);
  });

  it("refuses a photo that is not an image data URL", () => {
    expect(updateItem("v-01", { photo: "https://example.com/van.jpg" }, ADMIN)).toMatchObject({
      ok: false,
      reason: "That photo can't be used. Choose another.",
    });
  });

  it("refuses a photo that storage can't hold, and keeps nothing of it", async () => {
    const data = stubStorage(JSON.stringify(createSeedState(new Date())), () => {
      throw new Error("QuotaExceededError");
    });
    const fresh = await freshStore();

    expect(fresh.updateItem("v-01", { photo: PHOTO }, ADMIN)).toMatchObject({
      ok: false,
      reason: fresh.PHOTO_TOO_LARGE,
    });
    expect(fresh.loadState().items.find((i) => i.id === "v-01")?.photo).toBe(SEED_PHOTO);
    expect(data.get("shared-stuff-scheduler:v2")).not.toContain(PHOTO);

    const added = fresh.addItem(
      { code: "X-01", name: "Thing", categoryId: "vehicles", description: "", location: "", status: "active", photo: PHOTO },
      ADMIN,
    );
    expect(added).toMatchObject({ ok: false, reason: fresh.PHOTO_TOO_LARGE });
    expect(fresh.loadState().items.some((i) => i.code === "X-01")).toBe(false);
  });

  it("re-seeds when a saved photo is neither an upload nor an example photo", async () => {
    const saved = createSeedState(new Date());
    const items = saved.items.map((i) => (i.id === "v-01" ? { ...i, photo: "javascript:alert(1)" } : i));
    stubStorage(JSON.stringify({ ...saved, items }));
    const fresh = await freshStore();
    expect(fresh.loadState().items.find((i) => i.id === "v-01")?.photo).toBe(SEED_PHOTO);
  });

  it("keeps a valid saved photo", async () => {
    const saved = createSeedState(new Date());
    const items = saved.items.map((i) => (i.id === "v-01" ? { ...i, photo: PHOTO } : i));
    stubStorage(JSON.stringify({ ...saved, items }));
    const fresh = await freshStore();
    expect(fresh.loadState().items.find((i) => i.id === "v-01")?.photo).toBe(PHOTO);
  });
});
