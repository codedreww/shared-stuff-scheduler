import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Search, SearchX, X } from "lucide-react";

import { BookingDialog, type BookingDraft } from "@/components/BookingDialog";
import { EndBookingDialog } from "@/components/EndBookingDialog";
import { ItemCard } from "@/components/ItemCard";
import { PageHeader } from "@/components/PageHeader";
import { Timeline, type TimelineGroup } from "@/components/Timeline";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/lib/app-context";
import { MAX_DAYS, bookingPhase, isItemFree, toDateKey, toSlotKey } from "@/lib/booking";
import type { Booking } from "@/lib/booking";
import { dismissBrowseHint, isBrowseHintDismissed } from "@/lib/store";
import { formatWeekRange } from "@/lib/format";
import { draftRange, firstFreeDraft, shiftDate } from "@/lib/timeline";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** Find an item, see its week, and book it. */
export function Browse() {
  const { state, currentUser, isAdmin, canBook, browseCategoryId } = useApp();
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
  const [showHint, setShowHint] = useState(() => !isBrowseHintDismissed());

  function hideHint() {
    dismissBrowseHint();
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


  return (
    <>
      <PageHeader
        title="Browse"
        description={
          canBook
            ? `See what's free and book it for up to ${MAX_DAYS} days.`
            : "See what's booked and what's free across the company."
        }
        actions={
          canBook && (
          <Button
            size="lg"
            onClick={(event) => openDraft(newDraft(), event.currentTarget)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            New booking
          </Button>
          )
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

        <div className="flex min-w-0 items-center gap-1.5 lg:flex-1">
          <ChipScroller>
          <Chip pressed={categoryId === null} onClick={() => setCategoryId(null)}>
            All
          </Chip>
          {state.categories.map((category) => (
            <Chip
              key={category.id}
              pressed={categoryId === category.id}
              onClick={() => setCategoryId(categoryId === category.id ? null : category.id)}
            >
              {category.name}
            </Chip>
          ))}
          </ChipScroller>
          <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border" />
          <Chip pressed={freeOnly} onClick={() => setFreeOnly(!freeOnly)}>
            Free all 7 days
          </Chip>
        </div>
      </div>

      <div className="mb-2 hidden items-center gap-1 md:flex">
        <h2 aria-live="polite" className="mr-auto text-base font-medium tabular-nums">
          {formatWeekRange(weekStart)}
        </h2>
        <Button variant="outline" disabled={weekOffset === 0} onClick={() => setWeekOffset(0)}>
          Today
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Previous 7 days"
          onClick={() => setWeekOffset((w) => w - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Next 7 days"
          onClick={() => setWeekOffset((w) => w + 1)}
        >
          <ChevronRight />
        </Button>
      </div>

      {showHint && canBook && (
        <div role="note" className="mb-4 flex items-start gap-2 text-sm text-muted-foreground sm:items-center">
          <p className="flex-1 text-pretty">
            <span className="font-medium text-foreground">How to book: </span>
            <span className="hidden md:inline">
              click a free day on an item's row, or drag across days for a longer loan. Double-click
              one of your bookings to change it.
            </span>
            <span className="md:hidden">
              open an item to see its bookings, then choose when you'll pick it up and bring it back.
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
              canBook={canBook}
              onCreate={openDraft}
              onBook={(itemId, el) => openDraft(newDraft(itemId), el)}
              onEdit={onEdit}
              onCancel={onCancel}
            />
          </div>

          <div className="space-y-6 md:hidden">
            {groups.map(({ category, items }) => (
              <section key={category.id} aria-label={category.name}>
                <h2 className="mb-2.5 text-xs font-medium text-muted-foreground">
                  {category.name}
                </h2>
                <div className="divide-y border-y">
                  {items.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      category={category}
                      bookings={state.bookings}
                      users={state.users}
                      now={now}
                      currentUserId={currentUser.id}
                      canBook={canBook}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <BookingDialog draft={draft} onClose={() => setDraft(null)} onBooked={() => showHint && hideHint()} />

      <EndBookingDialog
        booking={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={(booking) => {
          // A cancelled bar is gone, so focus goes to that item's Book button.
          cancelledItemId.current = bookingPhase(booking, now) === "active" ? null : booking.itemId;
        }}
        finalFocus={() => {
          const id = cancelledItemId.current;
          if (!id) return true;
          return document.querySelector<HTMLElement>(`[data-book-item="${CSS.escape(id)}"]`) ?? true;
        }}
      />
    </>
  );
}

/** A rounded toggle button for filters. */
/**
 * The category chips on one line. When there are more than fit they scroll
 * sideways: the cut-off edge fades out and an arrow steps along. The arrows
 * are for the mouse only; tabbing to a chip scrolls it into view.
 */
function ChipScroller(props: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, props.children]);

  const step = (direction: 1 | -1) => {
    const el = ref.current;
    el?.scrollBy({ left: direction * el.clientWidth * 0.7, behavior: "smooth" });
  };
  const fade = "black 2.5rem";
  const mask = `linear-gradient(to right, ${more.left ? `transparent, ${fade}` : "black"}, ${
    more.right ? `black calc(100% - 2.5rem), transparent` : "black"
  })`;

  return (
    <div className="relative flex min-w-0 items-center">
      {more.left && <ScrollArrow direction={-1} onClick={() => step(-1)} />}
      <div
        ref={ref}
        role="group"
        aria-label="Filter by category"
        onScroll={measure}
        className="flex min-w-0 gap-1.5 overflow-x-auto overscroll-x-contain p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        {props.children}
      </div>
      {more.right && <ScrollArrow direction={1} onClick={() => step(1)} />}
    </div>
  );
}

function ScrollArrow(props: { direction: 1 | -1; onClick(): void }) {
  const Icon = props.direction === 1 ? ChevronRight : ChevronLeft;
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden="true"
      onClick={props.onClick}
      className={cn(
        "absolute z-10 hidden size-6 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm hover:text-foreground [@media(hover:hover)]:flex",
        props.direction === 1 ? "right-0" : "left-0",
      )}
    >
      <Icon className="size-3.5" />
    </button>
  );
}

function Chip(props: { pressed: boolean; onClick(): void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.pressed}
      onClick={props.onClick}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md px-2.5 whitespace-nowrap text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-8",
        props.pressed
          ? "bg-muted text-foreground"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      {props.children}
    </button>
  );
}

function EmptyState(props: { canClear: boolean; onClear(): void }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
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
