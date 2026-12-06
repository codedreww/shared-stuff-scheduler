import { useId, useRef, useState, type RefObject } from "react";
import { format } from "date-fns";
import { CalendarPlus, MapPin, Pencil } from "lucide-react";

import { BookingDialog, type BookingDraft } from "@/components/BookingDialog";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ItemDialog, type ItemDialogTarget } from "@/components/ItemDialog";
import { StatusDot } from "@/components/StatusDot";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useApp, type ItemDetail } from "@/lib/app-context";
import { bookingPhase, toDateKey } from "@/lib/booking";
import type { Booking, Category, Item } from "@/lib/booking";
import { PHASE_TONES, softColorClasses } from "@/lib/colors";
import { dateKeyToDate, formatRange, formatSlot } from "@/lib/format";
import { bookingsAhead, itemNow } from "@/lib/summary";
import { barFor, firstFreeDraft, isDayFree, rangeDays } from "@/lib/timeline";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const STRIP_DAYS = 7;
const LIST_DAYS = 14;

/**
 * The details panel for one item, opened from anywhere with openItem. A
 * dialog on wider screens, a full-height sheet on phones.
 */
export function ItemDetailDialog() {
  const { itemDetail, closeItem } = useApp();
  const bodyRef = useRef<HTMLDivElement>(null);
  const availabilityRef = useRef<HTMLElement>(null);

  // As in BookingDialog: keep the last item while closing, fresh content per
  // open, and remember what had focus so it gets it back.
  const [shown, setShown] = useState<{ detail: ItemDetail; key: number; opener: Element | null } | null>(
    null,
  );
  if (itemDetail !== null && itemDetail !== shown?.detail) {
    setShown({ detail: itemDetail, key: (shown?.key ?? 0) + 1, opener: document.activeElement });
  }
  const opener = shown?.opener;

  return (
    <Dialog
      open={itemDetail !== null}
      onOpenChange={(open) => {
        if (!open) closeItem();
      }}
    >
      <DialogContent
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl md:max-h-[calc(100dvh-2rem)]",
          // Phones: a full-height sheet.
          "max-md:inset-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-none",
        )}
        initialFocus={() =>
          (shown?.detail.section === "availability" ? availabilityRef.current : bodyRef.current) ?? true
        }
        finalFocus={() =>
          opener instanceof HTMLElement && opener.isConnected && opener !== document.body ? opener : true
        }
      >
        {shown && (
          <ItemDetails
            key={shown.key}
            itemId={shown.detail.itemId}
            bodyRef={bodyRef}
            availabilityRef={availabilityRef}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ItemDetails(props: {
  itemId: string;
  bodyRef: RefObject<HTMLDivElement | null>;
  availabilityRef: RefObject<HTMLElement | null>;
}) {
  const { state, currentUser, isAdmin, closeItem } = useApp();
  const now = useNow();
  const ids = { availability: useId(), upcoming: useId() };
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [editTarget, setEditTarget] = useState<ItemDialogTarget | null>(null);

  const item = state.items.find((i) => i.id === props.itemId);
  const category = item && state.categories.find((c) => c.id === item.categoryId);

  if (!item) {
    return (
      <>
        <div ref={props.bodyRef} tabIndex={-1} className="space-y-2 p-5 pr-12 outline-none">
          <DialogTitle>Item not found</DialogTitle>
          <DialogDescription>This item was removed. Its bookings are no longer listed.</DialogDescription>
        </div>
        <DialogFooter className="m-0 rounded-none">
          <Button variant="outline" onClick={closeItem}>
            Close
          </Button>
        </DialogFooter>
      </>
    );
  }

  const status = itemNow(item, state.bookings, now);
  const ahead = bookingsAhead(item.id, state.bookings, now, LIST_DAYS);
  const bookable = item.status === "active";
  const today = toDateKey(now);

  let statusText: string;
  if (status.kind === "off") statusText = "Out of service";
  else if (status.kind === "out") {
    const mine = status.booking.userId === currentUser.id;
    statusText = `Out until ${formatSlot(status.booking.end)}${mine ? " · with you" : ""}`;
  } else statusText = "Free now";

  const nameOf = (b: Booking) =>
    b.userId === currentUser.id ? "You" : (state.users.find((u) => u.id === b.userId)?.name ?? "Someone");

  return (
    <>
      <div
        ref={props.bodyRef}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 outline-none sm:p-5"
      >
        <Photo item={item} category={category} />

        <div className="mt-4 space-y-2 pr-8">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <DialogTitle className="text-xl font-semibold tracking-tight">{item.name}</DialogTitle>
            <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
              {item.code}
            </span>
          </div>
          <DialogDescription render={<div />} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {category && (
              <span className="inline-flex items-center gap-1.5">
                <CategoryIcon category={category} className="size-5 rounded" />
                {category.name}
              </span>
            )}
            {item.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                {item.location}
              </span>
            )}
          </DialogDescription>
          <p className="flex items-center gap-2 text-sm font-medium">
            <StatusDot tone={status.kind} />
            {statusText}
          </p>
          {item.description && (
            <p className="text-sm text-pretty whitespace-pre-line text-muted-foreground">{item.description}</p>
          )}
        </div>

        <section
          ref={props.availabilityRef}
          tabIndex={-1}
          aria-labelledby={ids.availability}
          className="mt-6 scroll-mt-4 rounded-lg outline-none"
        >
          <h3 id={ids.availability} className="mb-2 text-sm font-semibold">
            Availability, next 7 days
          </h3>
          <AvailabilityStrip itemId={item.id} today={today} now={now} />
          {!bookable && (
            <p className="mt-2 text-sm text-status-off-text">
              Out of service, so it can't be booked until an admin returns it to service.
            </p>
          )}
        </section>

        <section aria-labelledby={ids.upcoming} className="mt-6">
          <h3 id={ids.upcoming} className="mb-2 text-sm font-semibold">
            Upcoming bookings
          </h3>
          {ahead.length === 0 ? (
            <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
              Nothing booked in the next 14 days.{bookable && " It's free to book."}
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {ahead.map((b) => {
                const user = state.users.find((u) => u.id === b.userId);
                const phase = bookingPhase(b, now);
                return (
                  <li key={b.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    {user && <UserAvatar user={user} size="sm" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{nameOf(b)}</span>
                      <span className="block text-muted-foreground">{formatRange(b.start, b.end)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <StatusDot tone={PHASE_TONES[phase]} className="size-1.5" />
                      {phase === "active" ? "Out now" : "Upcoming"}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Phones: Book across the full width, the others side by side under it. */}
      <DialogFooter className="m-0 shrink-0 rounded-none pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:grid max-sm:grid-cols-2">
        <Button variant="outline" className={cn(!isAdmin && "max-sm:col-span-2")} onClick={closeItem}>
          Close
        </Button>
        {isAdmin && (
          <Button variant="outline" className="max-sm:col-start-1 max-sm:row-start-2" onClick={() => setEditTarget({ itemId: item.id })}>
            <Pencil data-icon="inline-start" aria-hidden="true" />
            Edit item
          </Button>
        )}
        {bookable && (
          <Button
            className="max-sm:col-span-2 max-sm:row-start-1"
            onClick={() => {
              const range = firstFreeDraft(item.id, today, STRIP_DAYS, state.bookings, now);
              setDraft({ itemId: item.id, ...range });
            }}
          >
            <CalendarPlus data-icon="inline-start" aria-hidden="true" />
            Book this item
          </Button>
        )}
      </DialogFooter>

      <BookingDialog draft={draft} onClose={() => setDraft(null)} />
      <ItemDialog target={editTarget} onClose={() => setEditTarget(null)} />
    </>
  );
}

/** The item's photo, large, or a tinted tile with its category icon. */
function Photo(props: { item: Item; category?: Category }) {
  const { item, category } = props;
  if (item.photo) {
    return (
      <img
        src={item.photo}
        alt={`Photo of ${item.name}`}
        className="aspect-[16/10] w-full rounded-xl bg-muted object-cover ring-1 ring-foreground/10"
      />
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex h-32 w-full items-center justify-center rounded-xl sm:h-40",
        category ? softColorClasses[category.color] : "bg-muted text-muted-foreground",
      )}
    >
      {category && (
        <CategoryIcon category={category} className="size-20 rounded-2xl bg-transparent [&_svg]:size-[70%]" />
      )}
    </div>
  );
}

/**
 * One row of seven day cells from today with the item's bookings drawn as
 * spans: yours in the accent, others neutral. Visual only; the list below
 * gives the same bookings in words.
 */
function AvailabilityStrip(props: { itemId: string; today: string; now: Date }) {
  const { state, currentUser } = useApp();
  const { today, now } = props;
  const days = rangeDays(today, STRIP_DAYS);
  const bookings = state.bookings.filter((b) => b.itemId === props.itemId);
  const nowPct = ((now.getHours() + now.getMinutes() / 60) / (STRIP_DAYS * 24)) * 100;
  const free = days.map((day) => isDayFree(props.itemId, day, bookings));

  return (
    <div>
      <div aria-hidden="true" className="grid grid-cols-7 text-center text-[0.7rem] text-muted-foreground">
        {days.map((day) => (
          <span key={day} className={cn("pb-1", day === today && "font-semibold text-brand")}>
            {format(dateKeyToDate(day), "EEE")}{" "}
            <span className="tabular-nums">{format(dateKeyToDate(day), "d")}</span>
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="relative h-9 overflow-hidden rounded-lg border bg-card">
        {days.map((day, i) => (
          <span
            key={day}
            className={cn(
              "absolute inset-y-0",
              i > 0 && "border-l border-border/70",
              free[i] && "bg-status-free/[0.07]",
            )}
            style={{ left: `${(i * 100) / STRIP_DAYS}%`, width: `${100 / STRIP_DAYS}%` }}
          />
        ))}
        <span className="absolute inset-y-0 left-0 bg-muted/80" style={{ width: `${nowPct}%` }} />
        {bookings.map((b) => {
          const bar = barFor(b, today, STRIP_DAYS);
          if (!bar) return null;
          const mine = b.userId === currentUser.id;
          return (
            <span
              key={b.id}
              className={cn(
                "absolute inset-y-1.5 rounded-md",
                mine
                  ? "bg-brand"
                  : "bg-[color-mix(in_oklch,var(--card),var(--foreground)_22%)] ring-1 ring-foreground/15 ring-inset",
                bar.clippedEnd && "rounded-r-none",
              )}
              style={{ left: `${bar.leftPct}%`, width: `calc(${bar.widthPct}% - 2px)` }}
            />
          );
        })}
        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-destructive/70" style={{ left: `${nowPct}%` }} />
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-4 rounded-sm bg-brand" />
          You
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-4 rounded-sm bg-[color-mix(in_oklch,var(--card),var(--foreground)_22%)] ring-1 ring-foreground/15 ring-inset"
          />
          Booked by others
        </span>
        <span>
          {free.filter(Boolean).length === STRIP_DAYS
            ? "Free every day this week."
            : `Free all day on ${free.filter(Boolean).length} of ${STRIP_DAYS} days.`}
        </span>
      </p>
    </div>
  );
}
