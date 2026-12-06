import { useCallback, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MousePointerClick, Plus, Search, SearchX, X } from "lucide-react";

import { BookingDialog, type BookingDraft } from "@/components/BookingDialog";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ItemCard } from "@/components/ItemCard";
import { PageHeader } from "@/components/PageHeader";
import { Timeline, type TimelineGroup } from "@/components/Timeline";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/lib/app-context";
import { MAX_DAYS, isItemFree, toDateKey, toSlotKey } from "@/lib/booking";
import type { Booking } from "@/lib/booking";
import { cancelBooking, dismissBrowseHint, isBrowseHintDismissed } from "@/lib/store";
import { formatRange, formatWeekRange } from "@/lib/format";
import { draftRange, firstFreeDraft, shiftDate } from "@/lib/timeline";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** Find an item, see its week, and book it. */
export function Browse() {
  const { state, currentUser, isAdmin, apply, browseCategoryId } = useApp();
  const now = useNow();
  const today = toDateKey(now);
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(browseCategoryId);
  const [freeOnly, setFreeOnly] = useState(false);
  // The timeline shows seven days, a whole number of weeks from today (0 =
  // starting today). Kept as an offset so the range follows the clock past midnight.
  const [weekOffset, setWeekOffset] = useState(0);
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  // Set when a cancel is confirmed: the bar that opened it is gone, so focus
  // goes to that item's Book button instead.
  const cancelledItemId = useRef<string | null>(null);
  // A first-run tip on how to book, until dismissed or the first booking.
  const [showHint, setShowHint] = useState(() => !isBrowseHintDismissed(currentUser.id));

  function hideHint() {
    dismissBrowseHint(currentUser.id);
    setShowHint(false);
  }

  const weekStart = shiftDate(today, weekOffset * 7);
  const weekEnd = shiftDate(weekStart, 7);
  const filtersActive = query.trim() !== "" || categoryId !== null || freeOnly;

  const groups: TimelineGroup[] = useMemo(() => {
    const words = query.trim().toLowerCase();
    return state.categories
      .map((category) => ({
        category,
        items: state.items.filter((item) => {
          if (item.categoryId !== category.id) return false;
          if (categoryId && item.categoryId !== categoryId) return false;
          if (words) {
            const haystack = [item.name, item.code, item.location, category.name]
              .join(" ")
              .toLowerCase();
            if (!haystack.includes(words)) return false;
          }
          if (freeOnly) {
            if (item.status !== "active") return false;
            const from = toSlotKey(weekStart, 0);
            const to = toSlotKey(weekEnd, 0);
            if (!isItemFree(item.id, from, to, state.bookings)) return false;
          }
          return true;
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [state, query, categoryId, freeOnly, weekStart, weekEnd]);

  // Focus the element the dialog should hand focus back to, then open it.
  const openDraft = useCallback((next: BookingDraft, returnFocus: HTMLElement | null) => {
    returnFocus?.focus({ preventScroll: true });
    setDraft(next);
  }, [setDraft]);

  const onEdit = useCallback(
    (bookingId: string, returnFocus: HTMLElement | null) => openDraft({ bookingId }, returnFocus),
    [openDraft],
  );

  const onCancel = useCallback((booking: Booking, returnFocus: HTMLElement | null) => {
    returnFocus?.focus({ preventScroll: true });
    cancelledItemId.current = null;
    setCancelTarget(booking);
  }, [setCancelTarget]);

  /**
   * A new booking on the first day in view that is still bookable, or for an
   * item, the first such day it is free.
   */
  function newDraft(itemId?: string): BookingDraft {
    const first = weekStart > today ? weekStart : today;
    const range = itemId
      ? firstFreeDraft(itemId, first, 7, state.bookings, now)
      : draftRange(first, first, now);
    return { itemId, ...range };
  }

  function clearFilters() {
    setQuery("");
    setCategoryId(null);
    setFreeOnly(false);
    // The Clear filters button goes away; carry on from the search box.
    searchRef.current?.focus();
  }

  const cancelItem = cancelTarget && state.items.find((i) => i.id === cancelTarget.itemId);
  const cancelOwner = cancelTarget && state.users.find((u) => u.id === cancelTarget.userId);

  return (
    <>
      <PageHeader
        title="Browse"
        description={`See what's free and book it for up to ${MAX_DAYS} days.`}
        actions={
          <Button
            size="lg"
            onClick={(event) => openDraft(newDraft(), event.currentTarget)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            New booking
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, code or place"
            aria-label="Search items"
            className="h-9 pl-8"
          />
        </div>

        <div role="group" aria-label="Filter items" className="flex flex-wrap gap-1.5">
          <Chip pressed={categoryId === null} onClick={() => setCategoryId(null)}>
            All
          </Chip>
          {state.categories.map((category) => (
            <Chip
              key={category.id}
              pressed={categoryId === category.id}
              onClick={() => setCategoryId(categoryId === category.id ? null : category.id)}
            >
              <CategoryIcon category={category} className="-ml-1 size-5 rounded-full" />
              {category.name}
            </Chip>
          ))}
          <span aria-hidden="true" className="mx-1 hidden w-px self-stretch bg-border sm:block" />
          <Chip pressed={freeOnly} onClick={() => setFreeOnly(!freeOnly)}>
            Free all 7 days
          </Chip>
        </div>
      </div>

      {showHint && (
        <div
          role="note"
          className="mb-4 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/[0.06] py-2.5 pr-2.5 pl-4 text-sm sm:items-center"
        >
          <MousePointerClick aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary sm:mt-0" />
          <p className="flex-1 text-pretty">
            <span className="font-medium">How to book: </span>
            <span className="hidden md:inline">
              click a free day on an item's row, or drag across days for a longer loan. You can also
              press Book next to the item.
            </span>
            <span className="md:hidden">
              press Book on an item, then choose when you'll pick it up and bring it back.
            </span>
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              hideHint();
              // The button goes away; carry on from the search box.
              searchRef.current?.focus();
            }}
          >
            Hide tip
          </Button>
        </div>
      )}

      <div className="mb-3 hidden flex-wrap items-center justify-between gap-3 md:flex">
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border bg-card">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous 7 days"
              className="rounded-r-none"
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Next 7 days"
              className="rounded-l-none border-l"
              onClick={() => setWeekOffset((w) => w + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
          <Button
            variant="outline"
            disabled={weekOffset === 0}
            onClick={() => setWeekOffset(0)}
          >
            Today
          </Button>
          <h2 aria-live="polite" className="ml-1 text-base font-semibold tabular-nums">
            {formatWeekRange(weekStart)}
          </h2>
        </div>
        <Legend />
      </div>

      {groups.length === 0 ? (
        <EmptyState onClear={clearFilters} canClear={filtersActive} />
      ) : (
        <>
          <div className="hidden md:block">
            <Timeline
              weekStart={weekStart}
              groups={groups}
              bookings={state.bookings}
              users={state.users}
              now={now}
              currentUserId={currentUser.id}
              isAdmin={isAdmin}
              onCreate={openDraft}
              onBook={(itemId, el) => openDraft(newDraft(itemId), el)}
              onEdit={onEdit}
              onCancel={onCancel}
            />
            <p className="mt-3 text-sm text-muted-foreground">
              Click a free day to book it, or drag across days for a longer loan. Double-click
              one of your bookings to change it.
            </p>
          </div>

          <div className="space-y-6 md:hidden">
            {groups.map(({ category, items }) => (
              <section key={category.id} aria-label={category.name}>
                <h2 className="mb-2.5 flex items-center gap-2 text-sm font-semibold">
                  <CategoryIcon category={category} className="size-6 rounded-md" />
                  {category.name}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {items.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      category={category}
                      bookings={state.bookings}
                      users={state.users}
                      now={now}
                      currentUserId={currentUser.id}
                      onBook={(el) => openDraft(newDraft(item.id), el)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <BookingDialog draft={draft} onClose={() => setDraft(null)} onBooked={() => showHint && hideHint()} />

      <AlertDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <AlertDialogContent
          finalFocus={() => {
            const id = cancelledItemId.current;
            if (!id) return true;
            return document.querySelector<HTMLElement>(`[data-book-item="${CSS.escape(id)}"]`) ?? true;
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget && cancelItem
                ? `${cancelItem.name}, ${formatRange(cancelTarget.start, cancelTarget.end)}${
                    cancelOwner && cancelOwner.id !== currentUser.id
                      ? `, booked by ${cancelOwner.name}`
                      : ""
                  }. It will be free for others to book.`
                : "It will be free for others to book."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep booking</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (cancelTarget) {
                  cancelledItemId.current = cancelTarget.itemId;
                  apply(cancelBooking(cancelTarget.id, currentUser.id), "Booking cancelled");
                }
                setCancelTarget(null);
              }}
            >
              Cancel booking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** A rounded toggle button for filters. */
function Chip(props: { pressed: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={cn(
        "inline-flex h-10 items-center gap-1.5 rounded-full md:h-8 border px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        props.pressed
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {props.children}
    </button>
  );
}

/** What the colours and lines on the timeline mean. */
function Legend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-5 rounded-sm bg-primary" />
        Your bookings
      </li>
      <li className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-3 w-5 rounded-sm bg-[color-mix(in_oklch,var(--card),var(--foreground)_12%)] ring-1 ring-foreground/15 ring-inset"
        />
        Booked by others
      </li>
      <li className="flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-0.5 bg-destructive/70" />
        Now
      </li>
    </ul>
  );
}

function EmptyState(props: { canClear: boolean; onClear(): void }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center">
      <span className="mb-4 inline-flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <SearchX className="size-5" aria-hidden="true" />
      </span>
      <h2 className="font-medium">No items match</h2>
      <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">
        {props.canClear
          ? "Try another search or category, or clear the filters to see everything."
          : "Nothing has been added yet. An admin can add items under Manage items."}
      </p>
      {props.canClear && (
        <Button variant="outline" className="mt-4" onClick={props.onClear}>
          <X data-icon="inline-start" aria-hidden="true" />
          Clear filters
        </Button>
      )}
    </div>
  );
}
