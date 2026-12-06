import { ClipboardList } from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { Placeholder, Stat } from "@/components/Placeholder";
import { useApp } from "@/lib/app-context";
import { bookingPhase } from "@/lib/booking";
import { useNow } from "@/lib/use-now";

/** Placeholder: Task 6 replaces the body with the bookings list. */
export function MyBookings() {
  const { state, currentUser } = useApp();
  const now = useNow();
  const mine = state.bookings.filter((b) => b.userId === currentUser.id);
  const count = (phase: ReturnType<typeof bookingPhase>) =>
    mine.filter((b) => bookingPhase(b, now) === phase).length;

  return (
    <>
      <PageHeader
        title="My bookings"
        description="Your loans that are out now, coming up, or already returned."
      />

      <section aria-label="Summary" className="mb-8 grid gap-3 sm:grid-cols-3">
        <Stat label="Active" value={count("active")} />
        <Stat label="Upcoming" value={count("upcoming")} />
        <Stat label="Past" value={count("past")} />
      </section>

      <Placeholder icon={ClipboardList} title="Your bookings">
        Each booking will be listed here with its item and dates, ready to edit or
        cancel.
      </Placeholder>
    </>
  );
}
