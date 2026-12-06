import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  ChevronRight,
  PackageCheck,
  Wrench,
} from "lucide-react";

import { BookingList } from "@/components/BookingRow";
import { CategoryIcon } from "@/components/CategoryIcon";
import { EmptyState } from "@/components/EmptyState";
import { ItemLink, ItemName } from "@/components/ItemLink";
import { PageHeader } from "@/components/PageHeader";
import { StatusDot } from "@/components/StatusDot";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { bookingPhase, parseSlotKey } from "@/lib/booking";
import type { Booking } from "@/lib/booking";
import { firstName, formatHour } from "@/lib/format";
import {
  availabilityByCategory,
  dueBackToday,
  greeting,
  relativeSlot,
  groupByPhase,
  isWithinDay,
  itemStatusCounts,
  startingToday,
} from "@/lib/summary";
import { statusDotClasses, type StatusTone } from "@/lib/colors";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** What you have out, what's next and what's free; admins see the whole company today instead. */
export function Dashboard() {
  const { state, currentUser, isAdmin, setPage, openBrowse } = useApp();
  const now = useNow();

  const mine = groupByPhase(
    state.bookings.filter((b) => b.userId === currentUser.id),
    now,
  );
  const availability = availabilityByCategory(state.categories, state.items, state.bookings, now);
  const free = availability.reduce((sum, a) => sum + a.free, 0);
  const total = availability.reduce((sum, a) => sum + a.total, 0);

  const browse = (
    <Button variant="outline" onClick={() => setPage("browse")}>
      <CalendarPlus data-icon="inline-start" aria-hidden="true" />
      Browse items
    </Button>
  );

  const hasOut = mine.active.length > 0;
  // Availability spans the page unless it shares a row with "Coming up".
  const wide = hasOut || isAdmin;

  const availabilitySection = (
    <Section title="Availability right now" className={wide ? "mt-10" : undefined}>
      <ul className={cn("-mx-3 grid gap-1", wide && "sm:grid-cols-2 lg:grid-cols-3")}>
        {availability.map(({ category, free, total, outOfService }) => (
          <li key={category.id}>
            <button
              type="button"
              onClick={() => openBrowse(category.id)}
              className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <CategoryIcon category={category} className="size-9" />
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
                className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              />
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );

  // Admins hold no bookings of their own, so they get the company view only.
  if (isAdmin) {
    return (
      <>
        <PageHeader
          title={`${greeting(now)}, ${firstName(currentUser.name)}`}
          actions={
            <Button size="lg" onClick={() => setPage("bookings")}>
              See all bookings
            </Button>
          }
        />
        <CompanyToday />
        {availabilitySection}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`${greeting(now)}, ${firstName(currentUser.name)}`}
        actions={
          <Button size="lg" onClick={() => setPage("browse")}>
            <CalendarPlus data-icon="inline-start" aria-hidden="true" />
            Book an item
          </Button>
        }
      />

      <Summary active={mine.active} upcoming={mine.upcoming} free={free} total={total} />

      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-8">
        {/* Only when something is out; otherwise the sentence above says so. */}
        {hasOut && (
          <Section title="Out with you now">
            <BookingList label="Out with you now" bookings={mine.active} hidePhase />
          </Section>
        )}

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

        {!hasOut && availabilitySection}
      </div>

      {hasOut && availabilitySection}
    </>
  );
}

/**
 * The state of your loans in one plain sentence: what's out, what's next and
 * how much is free. It replaces a row of counts that repeated the lists below.
 */
function Summary(props: { active: Booking[]; upcoming: Booking[]; free: number; total: number }) {
  const { state } = useApp();
  const now = useNow();
  const { active, upcoming, free, total } = props;
  const nameOf = (b: Booking) => {
    const item = state.items.find((i) => i.id === b.itemId);
    return item ? `the ${item.name}` : "a removed item";
  };
  const strong = "font-medium text-foreground";
  const firstOut = active[0];
  const next = upcoming[0];
  const urgent = firstOut !== undefined && isWithinDay(firstOut.end, now);

  return (
    <p aria-label="Summary" className="max-w-3xl border-y py-4 text-base leading-relaxed text-pretty text-muted-foreground">
      {active.length === 0 ? (
        <>
          You have <span className={strong}>nothing out</span> right now.
        </>
      ) : (
        <>
          You have{" "}
          <span className={strong}>{active.length === 1 ? `${nameOf(firstOut)} out` : `${active.length} items out`}</span>
          {active.length === 1 ? ", due back " : "; the first is due back "}
          <span className={urgent ? "font-medium text-status-due-text" : strong}>{relativeSlot(firstOut.end, now)}</span>.
        </>
      )}{" "}
      {upcoming.length === 0 ? (
        <>Nothing is booked ahead.</>
      ) : (
        <>
          Next up is{" "}
          <span className={strong}>
            {nameOf(next)}, {relativeSlot(next.start, now)}
          </span>
          {upcoming.length === 2 && ", and one more booking after that"}
          {upcoming.length > 2 && `, and ${upcoming.length - 1} more bookings after that`}.
        </>
      )}{" "}
      {total > 0 && (
        <>
          <span className={strong}>
            {free} of {total} items
          </span>{" "}
          {free === 1 && total === 1 ? "is" : "are"} free to book.
        </>
      )}
    </p>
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
  // Bookings still to come on items that are out of service: someone needs telling.
  const offlineIds = new Set(state.items.filter((i) => i.status !== "active").map((i) => i.id));
  const affected = state.bookings.filter(
    (b) => offlineIds.has(b.itemId) && bookingPhase(b, now) !== "past",
  ).length;

  return (
    <section aria-labelledby="company-heading">
      <h2 id="company-heading" className="mb-4 text-sm font-medium">
        Across the company
      </h2>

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
              "flex items-center gap-2.5 border-t pt-4",
            )}
          >
            <span
              aria-hidden="true"
              className={cn("shrink-0", offline > 0 ? "text-status-off-text" : "text-muted-foreground")}
            >
              {offline > 0 ? <AlertTriangle className="size-4" /> : <Wrench className="size-4" />}
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-medium">
                {offline === 0
                  ? "Every item is in service"
                  : offline === 1
                    ? "1 item out of service"
                    : `${offline} items out of service`}
              </span>
              {affected > 0 && (
                <span className="block text-status-off-text">
                  {affected === 1 ? "1 booking is affected" : `${affected} bookings are affected`}
                </span>
              )}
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
      <p className="text-sm text-muted-foreground">{props.empty}</p>
    );
  }
  return (
    <ul className="divide-y border-y">
      {props.bookings.map((b) => {
        const item = state.items.find((i) => i.id === b.itemId);
        const user = state.users.find((u) => u.id === b.userId);
        const hour = parseSlotKey(props.kind === "return" ? b.end : b.start).hour;
        return (
          <li key={b.id} className="flex items-center gap-3 py-2.5 text-sm">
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
        <h2 className="text-sm font-medium">{props.title}</h2>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

/**
 * The share of in-service items that are free (green) and out (amber), as
 * one bar of a fixed length, so it reads the same for 3 items or 300.
 */
function Meter(props: { free: number; total: number }) {
  const out = props.total - props.free;
  return (
    <span aria-hidden="true" className="mt-1.5 flex h-1 max-w-40 gap-0.5">
      {props.free > 0 && (
        <span className="min-w-1 basis-0 rounded-full bg-status-free" style={{ flexGrow: props.free }} />
      )}
      {out > 0 && <span className="min-w-1 basis-0 rounded-full bg-status-out" style={{ flexGrow: out }} />}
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
    <section aria-labelledby="by-status-heading">
      <h3 id="by-status-heading" className="text-sm font-medium">
        Items by status
      </h3>
      {total > 0 && (
        <div aria-hidden="true" className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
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
