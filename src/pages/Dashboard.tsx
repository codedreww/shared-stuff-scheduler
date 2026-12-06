import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  PackageCheck,
  PackageOpen,
  Wrench,
} from "lucide-react";

import { BookingList } from "@/components/BookingRow";
import { CategoryIcon } from "@/components/CategoryIcon";
import { EmptyState } from "@/components/EmptyState";
import { ItemLink, ItemName } from "@/components/ItemLink";
import { PageHeader } from "@/components/PageHeader";
import { StatTile } from "@/components/StatTile";
import { StatusDot } from "@/components/StatusDot";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { parseSlotKey } from "@/lib/booking";
import type { Booking } from "@/lib/booking";
import { firstName, formatHour } from "@/lib/format";
import {
  availabilityByCategory,
  dueBackToday,
  greeting,
  groupByPhase,
  isWithinDay,
  itemStatusCounts,
  startingToday,
} from "@/lib/summary";
import { statusDotClasses, type StatusTone } from "@/lib/colors";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** What you have out, what's next, what's free; and for admins, the whole company today. */
export function Dashboard() {
  const { state, currentUser, isAdmin, setPage, openBrowse } = useApp();
  const now = useNow();

  const mine = groupByPhase(
    state.bookings.filter((b) => b.userId === currentUser.id),
    now,
  );
  const dueSoon = mine.active.filter((b) => isWithinDay(b.end, now)).length;
  const availability = availabilityByCategory(state.categories, state.items, state.bookings, now);
  const free = availability.reduce((sum, a) => sum + a.free, 0);
  const total = availability.reduce((sum, a) => sum + a.total, 0);

  const browse = (
    <Button variant="outline" onClick={() => setPage("browse")}>
      <CalendarPlus data-icon="inline-start" aria-hidden="true" />
      Browse items
    </Button>
  );

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${firstName(currentUser.name)}`}
        description="What you have out, what's coming up, and what's free to book right now."
        actions={
          <Button size="lg" onClick={() => setPage("browse")}>
            <CalendarPlus data-icon="inline-start" aria-hidden="true" />
            Book an item
          </Button>
        }
      />

      <section aria-label="Summary" className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatTile
          label="Out with you now"
          value={mine.active.length}
          icon={PackageOpen}
          tone="out"
          hint={dueSoon > 0 ? `${dueSoon} due back within a day` : undefined}
          hintTone="due"
        />
        <StatTile label="Coming up" value={mine.upcoming.length} icon={CalendarClock} tone="upcoming" />
        <StatTile label="Items free right now" value={`${free} of ${total}`} icon={PackageCheck} tone="free" />
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-8">
        <Section title="Out with you now">
          <BookingList
            label="Out with you now"
            bookings={mine.active}
            hidePhase
            empty={
              <EmptyState icon={PackageOpen} title="Nothing out with you" compact>
                When you pick something up, it shows here with when it's due back.
              </EmptyState>
            }
          />
        </Section>

        <Section
          title="Coming up"
          action={
            mine.upcoming.length > 0 && (
              <Button variant="link" className="h-auto px-0" onClick={() => setPage("bookings")}>
                {mine.upcoming.length > 3 ? `See all ${mine.upcoming.length}` : "See all bookings"}
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Button>
            )
          }
        >
          <BookingList
            label="Coming up"
            bookings={mine.upcoming.slice(0, 3)}
            hidePhase
            empty={
              <EmptyState icon={CalendarPlus} title="Nothing booked yet" action={browse} compact>
                Find something free and book it for as long as you need.
              </EmptyState>
            }
          />
        </Section>
      </div>

      <Section title="Availability right now" className="mt-10">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {availability.map(({ category, free, total, outOfService }) => (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => openBrowse(category.id)}
                className="group flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left shadow-xs transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <CategoryIcon category={category} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{category.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {total === 0 ? "None in service" : `${free} of ${total} free`}
                    {outOfService > 0 && total > 0 && ` · ${outOfService} out of service`}
                  </span>
                  {total > 0 && <Meter free={free} total={total} />}
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
              </button>
            </li>
          ))}
        </ul>
      </Section>

      {isAdmin && <CompanyToday />}
    </>
  );
}

/** The admin's view of everyone's loans today. */
function CompanyToday() {
  const { state, setPage } = useApp();
  const now = useNow();

  const out = groupByPhase(state.bookings, now).active;
  const dueToday = dueBackToday(state.bookings, now);
  const starting = startingToday(state.bookings, now);
  const counts = itemStatusCounts(state.items, state.bookings, now);
  const offline = counts.offline;

  return (
    <section aria-labelledby="company-heading" className="mt-12 border-t pt-8">
      <div className="mb-6 space-y-1">
        <p className="text-xs font-semibold tracking-wide text-brand uppercase">Admin</p>
        <h2 id="company-heading" className="text-xl font-semibold tracking-tight">
          Across the company
        </h2>
      </div>

      <StatusBreakdown counts={counts} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[3fr_2fr]">
        <Section title={`Out right now (${out.length})`}>
          <BookingList
            label="Out right now"
            bookings={out}
            showOwner
            hidePhase
            readOnly
            empty={<EmptyState icon={PackageCheck} title="Everything is in" compact />}
          />
        </Section>

        <div className="space-y-8">
          <Section title="Due back today">
            <TodayList bookings={dueToday} kind="return" empty="Nothing is due back today." />
          </Section>
          <Section title="Starting today">
            <TodayList bookings={starting} kind="pick-up" empty="Nothing starts today." />
          </Section>

          <div
            className={cn(
              "flex items-center gap-3 rounded-xl border p-4",
              offline > 0 ? "border-status-off/30 bg-status-off-soft" : "bg-card",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex size-10 shrink-0 items-center justify-center rounded-lg",
                offline > 0 ? "bg-card text-status-off-text" : "bg-muted text-muted-foreground",
              )}
            >
              {offline > 0 ? <AlertTriangle className="size-5" /> : <Wrench className="size-5" />}
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-medium">
                {offline === 0
                  ? "Every item is in service"
                  : offline === 1
                    ? "1 item out of service"
                    : `${offline} items out of service`}
              </span>
            </p>
            <Button variant="outline" size="sm" onClick={() => setPage("items")}>
              Manage items
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** A tight list of who, what and what time, for today's comings and goings. */
function TodayList(props: { bookings: Booking[]; kind: "pick-up" | "return"; empty: string }) {
  const { state } = useApp();
  if (props.bookings.length === 0) {
    return (
      <p className="rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground">
        {props.empty}
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-xl border bg-card shadow-xs">
      {props.bookings.map((b) => {
        const item = state.items.find((i) => i.id === b.itemId);
        const user = state.users.find((u) => u.id === b.userId);
        const hour = parseSlotKey(props.kind === "return" ? b.end : b.start).hour;
        return (
          <li key={b.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            {user && <UserAvatar user={user} size="sm" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{user?.name ?? "Someone"}</span>
              <span className="block truncate text-muted-foreground">
                {item ? (
                  <ItemLink item={item}>
                    <span className="font-mono text-xs">{item.code}</span> · <ItemName>{item.name}</ItemName>
                  </ItemLink>
                ) : (
                  "Removed item"
                )}
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums">
              <span className="sr-only">{props.kind === "return" ? "Due back at " : "Picks up at "}</span>
              {formatHour(hour)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** A heading with an optional action on the right, then its content. */
function Section(props: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={props.className}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">{props.title}</h2>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

/** One small bar per in-service item: green when free, amber when out. */
function Meter(props: { free: number; total: number }) {
  return (
    <span aria-hidden="true" className="mt-2 flex gap-1">
      {Array.from({ length: props.total }, (_, i) => (
        <span
          key={i}
          className={cn("h-1.5 flex-1 rounded-full", i < props.free ? "bg-status-free" : "bg-status-out")}
        />
      ))}
    </span>
  );
}

/**
 * Every item by its state right now, as one proportion bar with a legend
 * underneath: free, out, out of service.
 */
function StatusBreakdown(props: { counts: { free: number; out: number; offline: number } }) {
  const { free, out, offline } = props.counts;
  const total = free + out + offline;
  const parts: { tone: StatusTone; label: string; count: number }[] = [
    { tone: "free", label: "Free now", count: free },
    { tone: "out", label: "Out now", count: out },
    { tone: "off", label: "Out of service", count: offline },
  ];
  return (
    <section aria-labelledby="by-status-heading" className="rounded-xl border bg-card p-4 shadow-xs sm:p-5">
      <h3 id="by-status-heading" className="text-sm font-semibold">
        Items by status
      </h3>
      {total > 0 && (
        <div aria-hidden="true" className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full">
          {parts
            .filter((p) => p.count > 0)
            .map((p) => (
              <span
                key={p.tone}
                className={cn("h-full first:rounded-l-full last:rounded-r-full", statusDotClasses[p.tone])}
                style={{ flexGrow: p.count }}
              />
            ))}
        </div>
      )}
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
        {parts.map((p) => (
          <li key={p.tone} className="flex items-center gap-2">
            <StatusDot tone={p.tone} />
            <span className="flex-1 text-muted-foreground">{p.label}</span>
            <span className="font-medium tabular-nums">{p.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
