# Shared Stuff Scheduler

A small web app for loaning out shared company items — vehicles, projectors, StarLink units, and anything else an admin adds — for one or more days, without double-booking.

Live demo: https://shared-stuff-scheduler.vercel.app/

Built with React, Vite, TypeScript, Tailwind CSS, and shadcn/ui (the Base UI variant), with tests in Vitest. There is still no server; data lives in the browser's `localStorage`, and the app is deployed on Vercel as a static site.

## What changed since the first version

The first version booked three fixed resources by the hour on a single day. This version is built around the three points of feedback on it.

- **"Someone should be able to add more things to loan out."** There is now an admin (John Doe) with a **Manage items** page: add items and categories, edit them, take an item out of service, or delete it. Each item is a single physical thing with its own code, such as `V-01`.
- **"No multi-day booking was a major loss."** A booking now runs from a pick-up time on one day to a return time on another, up to 14 days. Browse shows a seven-day timeline where you click a free day, or drag across several, to book.
- **"The frontend was bland."** It is now a sidebar app with a dashboard, colour-coded categories, a timeline with a "now" line, dark mode, and a phone layout with item cards and a bottom tab bar.

A second round, after trying it hands-on, added item details with photos, a way to see an item's next few days on a phone before booking it, and the rule that you extend your own booking rather than book the same item again straight after it. Buttons are now neutral, with one blue accent and a colour per status.

## How to run it

Requires Node.js 20.19+ or 22.12+ (what Vite 8 needs) and npm.

```bash
npm install
npm run dev
```

Open the local URL that Vite prints in the terminal.

Other scripts:

- `npm test` — runs the Vitest suite in `src/lib/`.
- `npm run build` — type-checks and builds the production bundle.

To go back to the example data, open the user menu (bottom of the sidebar, or your initials on a phone) and choose **Reset demo data**.

## What it does

- **Sign-in picker:** Choose one of five people. John Doe is the admin; the others are employees.
- **Dashboard:** What you have out and when it is due back, your next bookings, and how many of each category are free right now. The admin also sees everything that is out across the company, what is due back or starting today, and how many items are out of service.
- **Browse:** Search and category filters over a seven-day timeline, one row per item. Click a free day or drag across days to book, or press **Book** on a row. Hover a bar to see who has it; double-click your own to change it. A short tip explains this until you dismiss it or make your first booking. On a phone the timeline becomes item cards showing "Free now" or when the item is back, with **See bookings** and **Book**.
- **Item details:** Click an item's name or picture anywhere to see its photo, description, location, whether it is free now, its next seven days as a strip, and who has it booked over the next two weeks. **Book this item** starts a booking from there.
- **Booking form:** One dialog for booking and editing. It says as you type whether the item is free ("Available · 2 nights") or who has it, and on a clash offers free items in the same category. If the times run straight on from your own booking of the same item, it offers to extend that booking instead.
- **My bookings:** Active, Upcoming and Past tabs, with Edit and Cancel. Once an item is out with you, **Change return** lets you move only the return. You can cancel your own bookings until they end; the admin can switch to Everyone and cancel anyone's booking that has not ended. A booking that has ended can't be cancelled.
- **Manage items (admin):** Items by category with a thumbnail, code, location, status and how many bookings are out now or coming up. Each item can have a photo, which is resized in the browser before it is saved.

### How double bookings are prevented

- All booking rules live in `src/lib/booking.ts` as pure functions with no React, storage, or clock. Two bookings conflict when they are for the same item and `a.start < b.end && b.start < a.end`, where start and end are slot keys like `2026-12-08T09:00`. Because they are fixed-width local times, comparing the strings compares the times.
- The end is exclusive, so back-to-back loans work: one returned at 10:00 and the next picked up at 10:00. That holds between different people; your own back-to-back bookings of the same item are refused in favour of extending the first.
- The timeline and form warn about clashes as you go, but that is only a convenience. The real check runs in `src/lib/store.ts`, which re-reads `localStorage` and re-runs `validateBooking` before every write, so a second open tab with stale data cannot double-book.
- When you edit a booking, the check ignores the booking being edited, so keeping the same times does not clash with itself.
- There are 171 tests in `src/lib/` covering the overlap cases, validation, timeline maths, the store, and a check that the seed data has no conflicts.

## Assumptions

- **Mock sign-in:** Five people, one of them an admin, picked from a list. There are no passwords and no real security.
- **Instant confirmation:** A booking is confirmed when you make it, not requested and approved.
- **Continuous loans:** A multi-day booking holds the item the whole time, nights included.
- **Desk hours:** Pick-up and return are on the hour between 7:00 and 19:00. You cannot book a time that has already started.
- **14-day limit:** The longest loan is 14 days.
- **Individual items:** You book a specific unit by its code, not "any projector".
- **Extend, don't duplicate:** If you have an item 15:00 to 17:00 and ask for it 17:00 to 19:00, the app offers to extend your booking to 19:00 rather than make a second one. Once an item is out, only its return can change.
- **Out of service:** Blocks new bookings. Existing bookings stay and are flagged so people check with the desk; an item can only be deleted once none are left.
- **Per-browser data:** Everything lives in this browser's `localStorage`, photos included. Bookings are not shared between devices. Photos are shrunk to 960px and saved as JPEGs to fit; if the browser still runs out of room, the app says so and does not keep the photo.

## One decision I like

Keeping the booking rules in a small pure module (`src/lib/booking.ts`), separate from both the UI and `localStorage`.

- The same overlap formula survived the move from single-day hours to multi-day loans. Only the shape of a start and end changed (an hour on a date became a slot key), because the rules were isolated.
- The logic is easy to test on its own without mounting React or mocking storage, and the same module could run on a server later.
- The UI cannot bypass the rules, because `src/lib/store.ts` calls `validateBooking` on fresh state before every save.

## If I had more time

- **A shared database with an overlap constraint.** Postgres can refuse overlapping ranges for the same item itself, so two people on different devices could not double-book at the same moment.
- **Real sign-in.** Company accounts instead of the picker.
- **Check-out and return at the desk.** A QR code on each item, scanned when it goes out and comes back.
- **Late returns.** Handling an item that comes back late and runs into the next person's booking.
- **Booking by category.** Ask for "a projector" and have a free unit assigned automatically.
- **Notifications.** Reminders before pick-up and when something is due back.

## How I used AI tools

The first version was built with T3 Code and Claude, as described in that version's README on the `main` branch.

This version was planned in conversation with Claude, starting from the feedback, and written up as a plan in `docs/superpowers/plans/`. Claude Code subagents then built it task by task from that plan, and each task was reviewed and checked in the browser before moving on.

<!-- Andrew: add what you changed or questioned in this round -->
