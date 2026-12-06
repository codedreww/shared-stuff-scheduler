import { useState, type ReactNode } from "react";
import { CalendarPlus, History, PackageOpen, Search, SearchX, X } from "lucide-react";

import { BookingList } from "@/components/BookingRow";
import { CategoryIcon } from "@/components/CategoryIcon";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApp } from "@/lib/app-context";
import type { BookingPhase } from "@/lib/booking";
import { filterBookings, groupByPhase } from "@/lib/summary";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type Scope = "mine" | "everyone";

const TABS: { phase: BookingPhase; label: string }[] = [
  { phase: "active", label: "Active" },
  { phase: "upcoming", label: "Upcoming" },
  { phase: "past", label: "Past" },
];

const ALL = "all";

/** Your loans by phase; admins can also see everyone's. */
export function MyBookings() {
  const { state, currentUser, isAdmin, setPage } = useApp();
  const now = useNow();

  const [scope, setScope] = useState<Scope>("mine");
  const [categoryId, setCategoryId] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const everyone = isAdmin && scope === "everyone";
  const filtersActive = everyone && (categoryId !== ALL || query.trim() !== "");

  const shown = everyone
    ? filterBookings(
        state.bookings,
        { categoryId: categoryId === ALL ? null : categoryId, query },
        state.items,
        state.users,
      )
    : state.bookings.filter((b) => b.userId === currentUser.id);
  const groups = groupByPhase(shown, now);

  // Open on the first tab with something in it.
  const [tab, setTab] = useState<BookingPhase>(() => {
    const mine = groupByPhase(
      state.bookings.filter((b) => b.userId === currentUser.id),
      now,
    );
    return mine.active.length === 0 && mine.upcoming.length > 0 ? "upcoming" : "active";
  });

  const browse = (
    <Button onClick={() => setPage("browse")}>
      <CalendarPlus data-icon="inline-start" aria-hidden="true" />
      Browse items
    </Button>
  );

  function clearFilters() {
    setQuery("");
    setCategoryId(ALL);
  }

  function emptyFor(phase: BookingPhase): ReactNode {
    if (filtersActive) {
      return (
        <EmptyState
          icon={SearchX}
          title="No bookings match"
          action={
            <Button variant="outline" onClick={clearFilters}>
              <X data-icon="inline-start" aria-hidden="true" />
              Clear filters
            </Button>
          }
        >
          Try another name, item or category.
        </EmptyState>
      );
    }
    if (everyone) {
      const titles: Record<BookingPhase, string> = {
        active: "Nothing is out right now",
        upcoming: "Nothing booked across the company",
        past: "No past bookings yet",
      };
      return <EmptyState icon={PackageOpen} title={titles[phase]} />;
    }
    if (phase === "active") {
      return (
        <EmptyState icon={PackageOpen} title="Nothing out with you" action={browse}>
          Items you've picked up show here until you bring them back.
        </EmptyState>
      );
    }
    if (phase === "upcoming") {
      return (
        <EmptyState icon={CalendarPlus} title="Nothing booked yet" action={browse}>
          Find something free and book it for as long as you need.
        </EmptyState>
      );
    }
    return (
      <EmptyState icon={History} title="No past bookings yet" action={browse}>
        Loans you've returned show here.
      </EmptyState>
    );
  }

  const categoryOptions = [
    { value: ALL, label: "All categories" },
    ...state.categories.map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <>
      <PageHeader
        title={everyone ? "All bookings" : "My bookings"}
        description={
          everyone
            ? "Every booking across the company. You can cancel any that hasn't ended."
            : "Your loans that are out now, coming up, or already returned."
        }
        actions={isAdmin && <ScopeSwitch value={scope} onChange={setScope} />}
      />

      {everyone && (
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by person or item"
              aria-label="Search bookings"
              className="h-9 pl-8"
            />
          </div>
          <Select
            items={categoryOptions}
            value={categoryId}
            onValueChange={(value) => {
              if (typeof value === "string") setCategoryId(value);
            }}
          >
            <SelectTrigger aria-label="Category" className="h-9 w-full data-[size=default]:h-9 sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectItem value={ALL}>All categories</SelectItem>
              {state.categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <CategoryIcon category={c} className="size-5 rounded" />
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value as BookingPhase)} className="gap-4">
        <TabsList className="w-full sm:w-fit">
          {TABS.map(({ phase, label }) => (
            <TabsTrigger key={phase} value={phase} className="px-3">
              {label}
              <span
                className={cn(
                  "min-w-5 rounded-full px-1.5 text-xs tabular-nums",
                  groups[phase].length > 0 ? "bg-primary/15 text-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                {groups[phase].length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {TABS.map(({ phase, label }) => (
          <TabsContent key={phase} value={phase}>
            <BookingList
              label={`${label} bookings`}
              bookings={groups[phase]}
              showOwner={everyone}
              hidePhase
              empty={emptyFor(phase)}
            />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

/** Mine / Everyone, as two pressed-or-not buttons joined together. */
function ScopeSwitch(props: { value: Scope; onChange(value: Scope): void }) {
  const options: { value: Scope; label: string }[] = [
    { value: "mine", label: "Mine" },
    { value: "everyone", label: "Everyone" },
  ];
  return (
    <div role="group" aria-label="Whose bookings" className="inline-flex rounded-lg bg-muted p-[3px]">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={props.value === option.value}
          onClick={() => props.onChange(option.value)}
          className={cn(
            "h-10 rounded-md px-4 text-sm font-medium md:h-8 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            props.value === option.value
              ? "bg-background text-foreground shadow-sm dark:bg-input/30"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
