# Loan Scheduler Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single-day, three-resource scheduler into a sidebar app where employees book individual items for multi-day loans on a timeline, and an admin adds and manages the items.

**Architecture:** Still a static React app with no server. Three layers, unchanged in spirit: pure rules (`src/lib/booking.ts`, `src/lib/timeline.ts`) → storage (`src/lib/store.ts`, the only file touching `localStorage`) → pages and components. The store re-validates on fresh state before every write.

**Tech Stack:** React 19, Vite, TypeScript, Tailwind 4, shadcn/ui (Base UI variant), date-fns, lucide-react, next-themes, sonner, Vitest, oxlint.

**Spec:** The "Design" section below. It records what was agreed in conversation with Andrew on 2026-12-06, in response to TAQA's feedback.

## Why (TAQA's feedback)

1. Someone should be able to add more things to loan out.
2. No multi-day booking is a major loss; most items go out for more than a day.
3. The frontend is bland.

## Design

### Data model

```ts
type Role = "employee" | "admin";
type User = { id: string; name: string; role: Role };
type CategoryIcon = "car" | "projector" | "satellite" | "box" | "laptop" | "camera" | "wrench";
type CategoryColor = "blue" | "violet" | "orange" | "pink" | "green";
type Category = { id: string; name: string; icon: CategoryIcon; color: CategoryColor };
type ItemStatus = "active" | "out_of_service";
type Item = {
  id: string;
  code: string;        // short human ID, unique, e.g. "V-01"
  name: string;        // e.g. "Ford F-150"
  categoryId: string;
  description: string;
  location: string;    // e.g. "Bay 3"
  status: ItemStatus;
};
type Booking = {
  id: string;
  itemId: string;
  userId: string;
  start: string;       // slot key "YYYY-MM-DDTHH:00", local time, inclusive
  end: string;         // slot key, exclusive
};
```

Slot keys are fixed-width local-time strings, so string order equals time order and no time-zone maths is needed. This keeps the property the first version had with `date` strings.

### Booking rules

- Pick-up and return each happen on the hour between 7:00 and 19:00 inclusive (the desk's hours). The item is held continuously in between, nights included. So 7:00 one day to 7:00 the next is valid.
- `start < end`. Longest loan is 14 days (`MAX_DAYS`).
- A booking cannot start in the past or in an hour that has begun.
- The item must exist and be `active`.
- Two bookings conflict when they are for the same item and `a.start < b.end && b.start < a.end`. Back-to-back is allowed.
- Editing: only the owner, only before the booking starts. The conflict check ignores the booking being edited.
- Cancelling: the owner, or an admin for any booking.
- Item management (add, edit, out of service, delete, add category): admin only. Delete is refused while the item has any booking that has not ended; the admin marks it out of service instead.
- Marking an item out of service blocks new bookings. Existing bookings stay and are shown with a warning.

### Screens

Sidebar (desktop) / bottom tab bar (below `md`): Dashboard, Browse, My bookings, and for admins Manage items. User menu at the bottom of the sidebar: name, role, theme (light / dark / system), Switch user, Reset demo data.

- **Sign-in picker:** shown when no user is chosen. Five people as cards (one admin). Choosing one stores the session. Not real security; the README says so.
- **Dashboard:** "Out with you now", "Coming up" (next three), and availability by category today ("2 of 3 free") with a Book button. Admins also see "Out right now" for everyone, "Due back today", and the out-of-service count.
- **Browse:** search box, category chips, week timeline (one row per item grouped by category, seven day columns, bars placed by real pick-up and return hour, a "now" line). Previous / next / Today. Clicking free space on a row opens the booking form for that item and day; dragging across days pre-fills the range. Double-clicking your own bar opens it for editing. Below `md` the timeline becomes item cards showing "Free now" or "Back Thu 10:00" with a Book button.
- **Booking form (one dialog for create and edit):** item, pick-up date and hour, return date and hour, a live line that reads "Available · 2 nights" or names the clash ("Booked by Mary Doe until Wed 10:00"). On a clash it lists other free items in the same category as one-tap alternatives. Save is the only primary button.
- **My bookings:** tabs Active / Upcoming / Past, each row with item, code, dates, and Edit / Cancel. Admins get a Mine / Everyone switch.
- **Manage items (admin):** items grouped by category with code, name, location, status and count of upcoming bookings; search; Add item; edit dialog; out-of-service toggle with a confirmation that states how many upcoming bookings are affected; delete. "New category" lives inside the category select of the item form.

### Look

- Accent: teal (a nod to the brief's own palette). Category colours: blue, violet, orange, pink, green, used on icons and row markers only. Your bookings use the accent; other people's are neutral grey.
- Dark mode through `next-themes` with a class on `<html>`; every colour comes from CSS variables in `src/index.css`.
- Copy: sentence case, verb-first buttons, errors say what happened and what to do, empty states invite an action.

## Global Constraints

- No new runtime dependencies. No router library: the current page lives in React state and mirrors to `location.hash`.
- No server, no database. `localStorage` key `shared-stuff-scheduler:v2`; session key `shared-stuff-scheduler:session`. Data under the old `:v1` key is ignored.
- `src/lib/booking.ts` and `src/lib/timeline.ts` stay pure: no React, no storage, no reading the clock (`now` is a parameter).
- Only `src/lib/store.ts` touches `localStorage`.
- Every flow works by keyboard and by touch; double-click and drag are shortcuts, never the only way.
- `npm test`, `npm run lint` and `npm run build` pass at the end of every task.
- Work on the `improvement` branch only. Never push, never touch `main`.
- Do not add files under `src/components/ui/` by hand; add shadcn components with the CLI only if a task needs one that is missing.

## Review Focus

1. A browser that still holds `:v1` data opens the app: it seeds fresh `:v2` data and does not crash. (Task 2)
2. Editing a booking without changing its times: it must not clash with itself. (Task 1)
3. A booking form left open past the pick-up hour: saving is refused with "That time has already passed." and the form stays open. (Tasks 2, 4)
4. An item goes out of service while it has upcoming bookings: those bookings still render everywhere, flagged, and can be cancelled. (Tasks 1, 5, 6)
5. A booking that starts before the visible week or ends after it: the bar is clipped to the week, not dropped or overflowing. (Task 1)

---

### Task 1: Booking rules and timeline maths

**Files:**
- Rewrite: `src/lib/booking.ts`
- Create: `src/lib/timeline.ts`
- Rewrite: `src/lib/booking.test.ts`
- Create: `src/lib/timeline.test.ts`

**Interfaces — produces:**

```ts
// booking.ts — plus the types from the Design section
export type BookingRequest = Omit<Booking, "id">;
export type ValidationResult = { ok: true } | { ok: false; reason: string; conflict?: Booking };
export const OPEN_HOUR = 7; export const CLOSE_HOUR = 19; export const MAX_DAYS = 14;
export function toDateKey(d: Date): string;                       // "2026-12-08"
export function toSlotKey(date: string, hour: number): string;    // "2026-12-08T14:00"
export function parseSlotKey(key: string): { date: string; hour: number };
export function nowSlotKey(now: Date): string;                    // current hour's key
export function overlaps(a: Pick<Booking,"itemId"|"start"|"end">, b: Pick<Booking,"itemId"|"start"|"end">): boolean;
export function findConflict(request: Pick<Booking,"itemId"|"start"|"end">, bookings: Booking[], ignoreId?: string): Booking | undefined;
export function validateBooking(request: BookingRequest, bookings: Booking[], items: Item[], now: Date, ignoreId?: string): ValidationResult;
export type BookingPhase = "upcoming" | "active" | "past";
export function bookingPhase(booking: Pick<Booking,"start"|"end">, now: Date): BookingPhase;
export function isItemFree(itemId: string, start: string, end: string, bookings: Booking[], ignoreId?: string): boolean;
export function nights(start: string, end: string): number;       // calendar days between the two dates

// timeline.ts
export type Bar = { leftPct: number; widthPct: number; clippedStart: boolean; clippedEnd: boolean };
export function barFor(booking: Pick<Booking,"start"|"end">, rangeStartDate: string, days: number): Bar | null;
export function slotAt(pct: number, rangeStartDate: string, days: number): string; // snaps to an hour inside 7–19
```

`barFor` maps time linearly across `days * 24` hours; it returns `null` when the booking lies wholly outside the range.

Validation messages (exact): "Pick-up and return must be on the hour." · "The return must be after the pick-up." · "Pick-up and return must be between 7:00 and 19:00." · "A booking can be 14 days at most." · "That time has already passed." · "That item no longer exists." · "That item is out of service." · conflict: `Already booked from ${start} to ${end}.` formatted as "Tue 8 Dec 14:00".

- [ ] **Step 1: Write failing tests** in `booking.test.ts` covering: overlap true/false cases across days (overnight overlap, back-to-back at the same slot, different items); `findConflict` with and without `ignoreId` (Review Focus 2); each validation message above with a fixed `now = new Date(2026, 11, 7, 8, 0)`; a 14-day booking accepted and a 15-day one refused; 7:00 to 7:00 the next day accepted; pick-up at 19:00 with return the next morning accepted; pick-up at 6:00 or return at 20:00 refused; out-of-service and missing item refused; `bookingPhase` for before / during / after; `nights("2026-12-08T14:00","2026-12-10T10:00") === 2`; `toSlotKey("2026-12-08", 7) === "2026-12-08T07:00"`.
- [ ] **Step 2: Write failing tests** in `timeline.test.ts`: a booking from range start 00:00 to +24h over 7 days gives `leftPct 0`, `widthPct ≈ 14.2857`; a booking starting the day before the range is clipped (`leftPct 0`, `clippedStart true`); one ending after the range has `clippedEnd true` and `leftPct + widthPct === 100` (Review Focus 5); one wholly outside returns `null`; `slotAt` snaps 02:00 up to 07:00 and 22:00 down to 19:00.
- [ ] **Step 3:** Run `npm test`; expect failures for missing exports.
- [ ] **Step 4:** Implement both modules.
- [ ] **Step 5:** Run `npm test`; expect all passing. `tsc -b` will fail in files that still use the old model; that is expected until Task 3.
- [ ] **Step 6:** Commit: `Rework booking rules for items and multi-day loans`.

### Task 2: Store and seed data

**Files:**
- Rewrite: `src/lib/store.ts`, `src/data/seed.ts`
- Create: `src/lib/store.test.ts`

**Interfaces — consumes:** everything from Task 1.

**Interfaces — produces:**

```ts
export type AppState = { users: User[]; categories: Category[]; items: Item[]; bookings: Booking[] };
export type StoreResult<T = undefined> =
  | ({ ok: true; state: AppState } & (T extends undefined ? {} : { value: T }))
  | { ok: false; state: AppState; reason: string };
export function loadState(): AppState;
export function resetState(): AppState;
export function getSessionUserId(): string | null;
export function setSessionUserId(userId: string | null): void;
export function addBooking(request: BookingRequest): StoreResult<Booking>;
export function updateBooking(bookingId: string, actorId: string, changes: Pick<Booking,"itemId"|"start"|"end">): StoreResult<Booking>;
export function cancelBooking(bookingId: string, actorId: string): StoreResult;
export type ItemInput = Omit<Item, "id">;
export function addItem(input: ItemInput, actorId: string): StoreResult<Item>;
export function updateItem(itemId: string, changes: Partial<ItemInput>, actorId: string): StoreResult<Item>;
export function deleteItem(itemId: string, actorId: string): StoreResult;
export function addCategory(input: Omit<Category,"id">, actorId: string): StoreResult<Category>;
```

Store messages (exact): "Only an admin can manage items." · "That code is already used by another item." · "Enter a name." · "Enter a code." · "That booking no longer exists." · "You can only change your own bookings." · "A booking that has started can't be changed. Cancel it instead." · "This item still has bookings. Mark it out of service instead."

Seed: users John Doe (admin), Mary Doe, Steven Doe, Alex Doe, Jamie Doe. Categories Vehicles (car, blue), Projectors (projector, violet), StarLink units (satellite, orange). Items: three vehicles (V-01…V-03), two projectors (P-01, P-02), four StarLink units (S-01…S-04), each with a description and location; P-02 is out of service. About ten bookings dated relative to today: at least one active now, several multi-day, one back-to-back pair, none conflicting.

- [ ] **Step 1: Write failing tests** in `store.test.ts` (Vitest's node environment has no `localStorage`, so the store runs on its in-memory fallback; call `resetState()` in `beforeEach`): seed has no conflicts and every booking references an existing user and item; `addBooking` then the same request again is refused; `updateBooking` to the same times succeeds; `updateBooking` by a non-owner is refused; `cancelBooking` by an admin on someone else's booking succeeds; `addItem` by an employee is refused; duplicate code refused; `deleteItem` with an upcoming booking refused; a stubbed `localStorage` holding only a `:v1` entry yields seeded `:v2` state (Review Focus 1).
- [ ] **Step 2:** Run `npm test`; expect failures.
- [ ] **Step 3:** Implement. Keep the read-validate-write shape and the memory fallback from the current store. Validate the saved shape (four arrays) before trusting it.
- [ ] **Step 4:** Run `npm test`; all passing.
- [ ] **Step 5:** Commit: `Add items, roles and booking edits to the store`.

### Task 3: App shell, sign-in picker, theme

**Files:**
- Rewrite: `src/App.tsx`, `src/main.tsx`, `src/index.css` (colour tokens only)
- Create: `src/lib/app-context.tsx`, `src/components/AppShell.tsx`, `src/components/Sidebar.tsx`, `src/components/MobileNav.tsx`, `src/components/UserMenu.tsx`, `src/components/SignIn.tsx`, `src/components/CategoryIcon.tsx`, `src/lib/format.ts`, `src/pages/Dashboard.tsx`, `src/pages/Browse.tsx`, `src/pages/MyBookings.tsx`, `src/pages/ManageItems.tsx` (the four pages as headed placeholders)
- Delete: `src/components/DateControls.tsx`, `DayGrid.tsx`, `MyBookings.tsx`, `ResourceTabs.tsx`, `UserPicker.tsx`, and the unused `src/components/ui/badge.tsx`, `card.tsx`, `input.tsx` only if still unused at the end of Task 6 (leave them for now)

**Interfaces — produces:**

```ts
// app-context.tsx
export type Page = "dashboard" | "browse" | "bookings" | "items";
export type AppContextValue = {
  state: AppState; currentUser: User; isAdmin: boolean;
  page: Page; setPage(page: Page): void;
  apply<T>(result: StoreResult<T>, successMessage?: string): boolean; // sets state, toasts, returns ok
  signOut(): void; resetDemo(): void;
};
export function useApp(): AppContextValue;
// format.ts
export function formatSlot(key: string): string;            // "Tue 8 Dec 14:00"
export function formatRange(start: string, end: string): string; // "Tue 8 Dec 14:00 to Thu 10 Dec 10:00"
// CategoryIcon.tsx
export function CategoryIcon(props: { category: Category; className?: string }): JSX.Element;
```

- [ ] **Step 1:** Set the teal accent and the five category colours as CSS variables for light and dark in `src/index.css`; wrap the app in `ThemeProvider` from `next-themes` (`attribute="class"`, `defaultTheme="system"`) and remove the hard-coded `theme="light"` on the toaster.
- [ ] **Step 2:** Build `SignIn` (five person cards; admin labelled), `AppShell` with `Sidebar` at `md` and up and `MobileNav` below, and `UserMenu` (theme, Switch user, Reset demo data behind a confirmation).
- [ ] **Step 3:** Mirror `page` to `location.hash` and read it on load; an employee landing on `#items` is sent to the dashboard.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`; all pass.
- [ ] **Step 5:** In the browser: pick a user, switch pages, switch theme, switch user, reset; check 375px width has no sideways scroll.
- [ ] **Step 6:** Commit: `Add app shell with sidebar, sign-in picker and dark mode`.

### Task 4: Browse timeline and booking form

**Files:**
- Rewrite: `src/pages/Browse.tsx`
- Create: `src/components/Timeline.tsx`, `src/components/TimelineRow.tsx`, `src/components/ItemCard.tsx`, `src/components/BookingDialog.tsx`, `src/components/DateTimeField.tsx`

**Interfaces — produces:**

```ts
export type BookingDraft = { bookingId?: string; itemId?: string; start?: string; end?: string };
export function BookingDialog(props: { draft: BookingDraft | null; onClose(): void }): JSX.Element;
```

A draft with `bookingId` edits; without it creates. The dialog validates with `validateBooking` on every change (passing `bookingId` as `ignoreId`) and saves through `addBooking` / `updateBooking` and `apply`.

- [ ] **Step 1:** `Timeline`: week header, rows grouped by category, bars from `barFor`, a "now" line, out-of-service rows shaded with a label, today's column tinted. Bars are buttons with an accessible name ("Ford F-150, Mary Doe, Tue 8 Dec 14:00 to Thu 10 Dec 10:00").
- [ ] **Step 2:** Pointer handling on free row space using `slotAt`: click opens a draft for that item starting that day (default 9:00 to 17:00, moved later if the hour has passed); mouse or pen drag across days sets the range. Each row also has a visible Book button, so nothing depends on dragging.
- [ ] **Step 3:** `BookingDialog` and `DateTimeField` (calendar popover plus hour select; past days disabled). Live availability line; on a clash list up to three free items in the same category as buttons that switch the item. Editing shows Cancel booking with a confirmation.
- [ ] **Step 4:** Search, category chips, a "Free this week" chip, week navigation, and the `ItemCard` list below `md`.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`.
- [ ] **Step 6:** In the browser: book a three-day loan by drag and by form; try to book over an existing bar and take a suggested alternative; double-click your bar and move it; leave times unchanged and save; confirm another user's bar cannot be edited; repeat the booking by keyboard only and at 375px.
- [ ] **Step 7:** Commit: `Add item timeline and booking form`.

### Task 5: Dashboard and My bookings

**Files:**
- Rewrite: `src/pages/Dashboard.tsx`, `src/pages/MyBookings.tsx`
- Create: `src/components/BookingRow.tsx`, `src/components/EmptyState.tsx`

**Interfaces — consumes:** `BookingDialog`, `BookingDraft` (Task 4), `bookingPhase`, `isItemFree`, `useApp`.

- [ ] **Step 1:** `BookingRow`: category icon, item name and code, range, phase, Edit (upcoming and own only) and Cancel; a warning line when the item is out of service (Review Focus 4).
- [ ] **Step 2:** My bookings with Active / Upcoming / Past tabs and counts; admins get Mine / Everyone, and Everyone shows the borrower's name.
- [ ] **Step 3:** Dashboard as described in the Design section; the availability cards open Browse filtered to that category.
- [ ] **Step 4:** Empty states with an action ("Book your first item").
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`; check each list in the browser as an employee and as the admin.
- [ ] **Step 6:** Commit: `Add dashboard and bookings pages`.

### Task 6: Manage items (admin)

**Files:**
- Rewrite: `src/pages/ManageItems.tsx`
- Create: `src/components/ItemDialog.tsx`

- [ ] **Step 1:** Item list grouped by category with code, name, location, status, upcoming-booking count, search, and Add item.
- [ ] **Step 2:** `ItemDialog` for add and edit: name, code (suggested from the category, e.g. next "V-04"), category select with "New category" (name, icon, colour), description, location. Errors from the store show next to the field they concern.
- [ ] **Step 3:** Out-of-service toggle with a confirmation stating the number of upcoming bookings; delete with the store's refusal shown as a toast.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`. In the browser: add a category and an item, book it as an employee, mark it out of service, confirm new bookings are refused and the old one is flagged.
- [ ] **Step 5:** Remove any file under `src/components/` that nothing imports. Commit: `Add admin item management`.

### Task 7: Experience pass and README

**Files:**
- Modify: any component from Tasks 3–6; `README.md`; `package.json` (`engines`)

- [ ] **Step 1:** Walk every flow as a new employee and as the admin at 1280px and 375px, in light and dark. Fix anything that needs explaining: unclear labels, missing feedback after an action, focus not returning after a dialog closes, colour contrast below 4.5:1, tap targets under 40px.
- [ ] **Step 2:** Rewrite the README: what changed in response to the feedback, how to run, assumptions (one admin, mock sign-in, continuous multi-day holds, desk hours, 14-day limit, per-browser data), one decision, what is next (shared database with an overlap constraint, real sign-in, check-out and return with QR codes, late returns), and how AI tools were used.
- [ ] **Step 3:** Run `npm test && npm run lint && npm run build`. Commit: `Polish the experience and update the README`.
