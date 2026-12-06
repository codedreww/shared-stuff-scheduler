import { CalendarClock, PackageCheck, PackageOpen } from "lucide-react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { PageHeader } from "@/components/PageHeader";
import { Stat } from "@/components/Placeholder";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { bookingPhase } from "@/lib/booking";
import { useNow } from "@/lib/use-now";
import { firstName } from "@/lib/format";

/** Placeholder: Task 5 replaces the body with the full dashboard. */
export function Dashboard() {
  const { state, currentUser, setPage, openBrowse } = useApp();
  const now = useNow();

  const mine = state.bookings.filter((b) => b.userId === currentUser.id);
  const outWithYou = mine.filter((b) => bookingPhase(b, now) === "active").length;
  const comingUp = mine.filter((b) => bookingPhase(b, now) === "upcoming").length;

  const outNow = new Set(
    state.bookings.filter((b) => bookingPhase(b, now) === "active").map((b) => b.itemId),
  );
  const isFreeNow = (itemId: string) => !outNow.has(itemId);
  const usable = state.items.filter((i) => i.status === "active");
  const freeNow = usable.filter((i) => isFreeNow(i.id)).length;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName(currentUser.name)}`}
        description="What you have out, what's coming up, and what's free to book right now."
        actions={<Button onClick={() => setPage("browse")}>Book an item</Button>}
      />

      <section aria-label="Summary" className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Out with you now"
          value={outWithYou}
          icon={<StatIcon icon={PackageOpen} />}
        />
        <Stat label="Coming up" value={comingUp} icon={<StatIcon icon={CalendarClock} />} />
        <Stat
          label="Items free right now"
          value={`${freeNow} of ${usable.length}`}
          icon={<StatIcon icon={PackageCheck} />}
        />
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-semibold">Availability right now</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.categories.map((category) => {
            const items = usable.filter((i) => i.categoryId === category.id);
            const free = items.filter((i) => isFreeNow(i.id)).length;
            return (
              <li
                key={category.id}
                className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs"
              >
                <CategoryIcon category={category} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{category.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {items.length === 0 ? "None in service" : `${free} of ${items.length} free`}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Book from ${category.name}`}
                  onClick={() => openBrowse(category.id)}
                >
                  Book
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function StatIcon(props: { icon: typeof PackageOpen }) {
  const Icon = props.icon;
  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
      <Icon className="size-5" />
    </span>
  );
}
