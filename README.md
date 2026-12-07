# Shared Stuff Scheduler

A small web app for loaning out shared company items — vehicles, projectors, StarLink units, and anything else an admin adds — for one or more days, without double-booking.

Live demo: https://shared-stuff-scheduler.vercel.app/

Built with React, Vite, TypeScript, Tailwind CSS, and shadcn/ui (the Base UI variant), with tests in Vitest. There is still no server; data lives in the browser's `localStorage`, and the app is deployed on Vercel as a static site.

## What changed since the first version

The first version let you book one of three fixed resources by the hour, on a single day. I took the feedback on it and rebuilt the app around three changes: an admin can add items, an employee can borrow an item for several days, and the whole interface was redesigned to be easier to use.

- **An admin can now manage what is loaned out.** The admin (John Doe) has a **Manage items** page to add items and categories, edit them, take an item out of service, or delete it. Each item is a single physical thing with its own code, such as `V-01`.
- **Bookings can now span several days.** A booking runs from a pick-up time on one day to a return time on another, up to 14 days. Browse shows a seven-day timeline where you click a free day, or drag across several, to book.
- **The frontend was redesigned.** It is now a sidebar app with a dashboard, colour-coded categories, a timeline with a "now" line, dark mode, and a phone layout with item cards and a bottom tab bar.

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

- **Sign-in picker:** Choose one of five people. John Doe is the admin; the others are employees. The admin manages items and can cancel anyone's booking, so the admin can't book items: that keeps the queue fair.
- **Dashboard:** One sentence saying what you have out, what is next and how much is free, then your next bookings and how many of each category are free right now. The admin sees the company view instead: everything that is out, what is due back or starting today, and how many items are out of service.
- **Browse:** Search and category filters over a seven-day timeline, one row per item. Click a free day or drag across days to book, or press **Book** on a row. Hover a bar to see who has it; double-click your own to change it. A short tip explains this until someone dismisses it or makes a booking; after that it stays hidden in that browser, whoever signs in. On a phone the timeline becomes item cards showing "Free now" or when the item is back, with one button that opens the item's page: its next seven days, who has it booked, and the booking form in the same panel.
- **Item details:** Click an item's name or picture anywhere to see its photo, description, location, whether it is free now, its next seven days as a strip, and who has it booked over the next two weeks. **Book this item** starts a booking from there.
- **Booking form:** One dialog for booking and editing. It says as you type whether the item is free ("Available · 2 nights") or who has it, and on a clash offers free items in the same category. If the times run straight on from your own booking of the same item, it offers to extend that booking instead.
- **My bookings:** Active, Upcoming and Past tabs, with Edit and Cancel. Once an item is out with you, **Change return** lets you move only the return and **Return now** ends the booking at the current hour, so the item is free for others and the loan stays in Past. For the admin this page is **All bookings**: everyone's, with search and a category filter, Cancel on any booking that has not started and **Mark returned** on any that is out. A booking that has ended can't be changed.
- **Manage items (admin):** Items by category with a thumbnail, code, location, status (in service, out now, or out of service) and how many bookings are out now or coming up. An item can be taken out of service from its menu or from **Edit**, but not while it is out with someone. Each item can have a photo, which is resized in the browser before it is saved.

### How double bookings are prevented

- All booking rules live in `src/lib/booking.ts` as pure functions with no React, storage, or clock. Two bookings conflict when they are for the same item and `a.start < b.end && b.start < a.end`, where start and end are slot keys like `2026-12-08T09:00`. Because they are fixed-width local times, comparing the strings compares the times.
- The end is exclusive, so back-to-back loans work: one returned at 10:00 and the next picked up at 10:00. That holds between different people; your own back-to-back bookings of the same item are refused in favour of extending the first.
- The timeline and form warn about clashes as you go, but that is only a convenience. The real check runs in `src/lib/store.ts`, which re-reads `localStorage` and re-runs `validateBooking` before every write, so a second open tab with stale data cannot double-book.
- When you edit a booking, the check ignores the booking being edited, so keeping the same times does not clash with itself.
- There are 180 tests in `src/lib/` covering the overlap cases, validation, timeline maths, the store, and a check that the seed data has no conflicts.

## Assumptions

- **Mock sign-in:** Five people, one of them an admin, picked from a list. There are no passwords and no real security.
- **Instant confirmation:** A booking is confirmed when you make it, not requested and approved. The problem in the brief is two people wanting the same thing at once, and first come, first served with a hard overlap check settles that without making anyone wait on an approver.
- **Continuous loans:** A multi-day booking holds the item the whole time, nights included.
- **Desk hours:** Pick-up and return are on the hour between 7:00 and 19:00. You cannot book a time that has already started.
- **14-day limit:** The longest loan is 14 days.
- **Individual items:** You book a specific unit by its code, not "any projector".
- **Extend, don't duplicate:** If you have an item 15:00 to 17:00 and ask for it 17:00 to 19:00, the app offers to extend your booking to 19:00 rather than make a second one. Once an item is out, only its return can change.
- **Out of service:** Blocks new bookings. Existing bookings stay and are flagged so people check with the desk; an item can only be deleted once none are left.
- **Per-browser data:** Everything lives in this browser's `localStorage`, including photos an admin uploads. Bookings are not shared between devices. The example items' photos are files in `public/items/`. Uploaded photos are shrunk to 960px and saved as JPEGs to fit; if the browser still runs out of room, the app says so and does not keep the photo.

## One decision I like

Keeping the booking rules in a small pure module (`src/lib/booking.ts`), separate from both the UI and `localStorage`.

- The same overlap formula survived the move from single-day hours to multi-day loans. Only the shape of a start and end changed (an hour on a date became a slot key), because the rules were isolated.
- The logic is easy to test on its own without mounting React or mocking storage, and the same module could run on a server later.
- The UI cannot bypass the rules, because `src/lib/store.ts` calls `validateBooking` on fresh state before every save.

## Next steps

- **A shared database.** Bookings live in one browser today, so two people on two devices can still book the same item. A real database would hold one copy for everyone, and Postgres can refuse overlapping ranges for the same item itself, so the overlap rule would hold even when two requests arrive at the same moment.
- **Real sign-in.** Company accounts instead of the name picker, so the roles (employee, admin) are enforced by the server and not by the page.
- **A desk role for check-out and check-in.** Right now the app trusts the clock: an item counts as out when its start time passes and as returned when its end time passes, whether or not anyone collected it. I would add a third role, a desk employee, and tie it to email:
  1. When I book, I get a confirmation email with the item, the times and a booking reference.
  2. At pick-up, I show that email. The desk employee finds the booking by my email or the reference and marks the item **checked out**.
  3. When I bring it back, they mark it **checked in**.

  The item's status would then reflect what actually happened. That also makes it possible to handle no-shows (release the item if nobody collects it) and late returns (warn the next person before their booking starts).

## How I used AI tools

The first version was built with T3 Code and Claude, as described in that version's README on the `main` branch.

This version was planned in conversation with Claude, starting from the feedback, and written up as a plan in `docs/superpowers/plans/`. Claude Code subagents then built it task by task from that plan, and each task was reviewed and checked in the browser before moving on.
