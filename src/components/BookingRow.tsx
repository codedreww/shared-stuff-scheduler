import { useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Clock, Package, Pencil, X } from "lucide-react";

import { BookingDialog, type BookingDraft } from "@/components/BookingDialog";
import { ItemLink, ItemName, ItemThumbLink } from "@/components/ItemLink";
import { StatusBadge } from "@/components/StatusDot";
import { UserAvatar } from "@/components/UserAvatar";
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
import { useApp } from "@/lib/app-context";
import { bookingPhase } from "@/lib/booking";
import type { Booking, BookingPhase } from "@/lib/booking";
import { PHASE_TONES } from "@/lib/colors";
import { formatRange } from "@/lib/format";
import { cancelBooking } from "@/lib/store";
import { dueBackText, isWithinDay, startsText } from "@/lib/summary";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const PHASE_LABELS: Record<BookingPhase, string> = {
  active: "Out now",
  upcoming: "Upcoming",
  past: "Returned",
};

/**
 * One booking: what, when, its phase, and (when allowed) Edit, or Change
 * return once it is out, and Cancel.
 * Flags bookings on items that are out of service or were removed.
 */
function BookingRow(props: {
  booking: Booking;
  /** Show who booked it, for lists that mix people. */
  showOwner?: boolean;
  /** Hide the phase badge when the list heading already says it. */
  hidePhase?: boolean;
  /** Leave out Edit and Cancel, for read-only overviews. */
  readOnly?: boolean;
  onEdit(booking: Booking, opener: HTMLElement): void;
  onCancel(booking: Booking): void;
}) {
  const { booking, showOwner, hidePhase, readOnly } = props;
  const { state, currentUser, isAdmin } = useApp();
  const now = useNow();

  const item = state.items.find((i) => i.id === booking.itemId);
  const category = item && state.categories.find((c) => c.id === item.categoryId);
  const owner = state.users.find((u) => u.id === booking.userId);
  const phase = bookingPhase(booking, now);
  const own = booking.userId === currentUser.id;

  const canEdit = !readOnly && own && phase !== "past" && item !== undefined;
  const canCancel = !readOnly && phase !== "past" && (own || isAdmin);
  const itemName = item?.name ?? "Removed item";

  let timing: { text: string; urgent: boolean } | null = null;
  if (phase === "active") timing = { text: dueBackText(booking.end, now), urgent: isWithinDay(booking.end, now) };
  const starts = phase === "upcoming" ? startsText(booking.start, now) : null;
  if (starts) timing = { text: starts, urgent: false };

  let warning: string | null = null;
  if (!item) warning = "This item was removed.";
  else if (item.status === "out_of_service" && phase === "upcoming") {
    warning = "This item is out of service. Check with the desk before pick-up.";
  } else if (item.status === "out_of_service" && phase === "active") {
    warning = "This item is out of service. Check with the desk.";
  }

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-3 shadow-xs @lg:flex-row @lg:items-center @lg:p-4",
        phase === "past" && "bg-card/60",
      )}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        {item ? (
          <ItemThumbLink item={item} category={category} className={cn("size-10", phase === "past" && "opacity-60")} />
        ) : (
          <span
            aria-hidden="true"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"
          >
            <Package className="size-[55%]" strokeWidth={1.75} />
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className={cn("font-medium leading-snug", !item && "text-muted-foreground")}>
              {item ? (
                <ItemLink item={item}>
                  <ItemName>{itemName}</ItemName>
                </ItemLink>
              ) : (
                itemName
              )}
            </h3>
            {item && (
              <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                {item.code}
              </span>
            )}
            {!hidePhase && (
              <StatusBadge tone={PHASE_TONES[phase]}>{PHASE_LABELS[phase]}</StatusBadge>
            )}
          </div>

          <p className="text-sm text-muted-foreground">{formatRange(booking.start, booking.end)}</p>

          {timing && (
            <p
              className={cn(
                "flex items-center gap-1.5 text-sm",
                timing.urgent ? "font-medium text-status-due-text" : "text-foreground",
              )}
            >
              <Clock className="size-3.5 shrink-0" aria-hidden="true" />
              {timing.text}
            </p>
          )}

          {showOwner && owner && (
            <p className="flex items-center gap-1.5 pt-0.5 text-sm">
              <UserAvatar user={owner} size="sm" className="size-5" fallbackClassName="text-[0.6rem]" />
              <span className="truncate">
                {owner.name}
                {own && <span className="text-muted-foreground"> (you)</span>}
              </span>
            </p>
          )}

          {warning && (
            <p className="flex items-start gap-1.5 pt-0.5 text-sm font-medium text-status-off-text">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {warning}
            </p>
          )}
        </div>
      </div>

      {(canEdit || canCancel) && (
        <div className="flex gap-2 pl-13 @lg:shrink-0 @lg:pl-0">
          {canEdit && (
            <Button
              variant="outline"
              aria-label={phase === "active" ? `Change return for ${itemName}` : `Edit booking for ${itemName}`}
              onClick={(event) => props.onEdit(booking, event.currentTarget)}
            >
              <Pencil data-icon="inline-start" aria-hidden="true" />
              {phase === "active" ? "Change return" : "Edit"}
            </Button>
          )}
          {canCancel && (
            <Button
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Cancel booking for ${itemName}${own ? "" : ` by ${owner?.name ?? "someone else"}`}`}
              onClick={() => props.onCancel(booking)}
            >
              <X data-icon="inline-start" aria-hidden="true" />
              Cancel
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * A list of booking rows with the edit dialog and cancel confirmation they
 * open. Shows `empty` when there is nothing to list. Rows put their buttons
 * beside the details only when the list itself is wide enough.
 */
export function BookingList(props: {
  bookings: Booking[];
  label: string;
  showOwner?: boolean;
  hidePhase?: boolean;
  readOnly?: boolean;
  empty?: ReactNode;
}) {
  const { state, currentUser, apply } = useApp();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const confirmedRef = useRef(false);

  const cancelItem = cancelTarget && state.items.find((i) => i.id === cancelTarget.itemId);
  const cancelOwner = cancelTarget && state.users.find((u) => u.id === cancelTarget.userId);

  return (
    <>
      {props.bookings.length === 0 ? (
        props.empty
      ) : (
        <ul ref={listRef} tabIndex={-1} aria-label={props.label} className="@container space-y-2.5 outline-none">
          {props.bookings.map((booking) => (
            <BookingRow
              key={booking.id}
              booking={booking}
              showOwner={props.showOwner}
              hidePhase={props.hidePhase}
              readOnly={props.readOnly}
              onEdit={(b, opener) => {
                opener.focus({ preventScroll: true });
                setDraft({ bookingId: b.id });
              }}
              onCancel={(b) => {
                confirmedRef.current = false;
                setCancelTarget(b);
              }}
            />
          ))}
        </ul>
      )}

      <BookingDialog draft={draft} onClose={() => setDraft(null)} />

      <AlertDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      >
        <AlertDialogContent
          // The row goes away once cancelled, so land on the list instead.
          finalFocus={() => (confirmedRef.current ? (listRef.current ?? true) : true)}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget
                ? `${cancelItem?.name ?? "Removed item"}, ${formatRange(cancelTarget.start, cancelTarget.end)}${
                    cancelOwner && cancelOwner.id !== currentUser.id ? `, booked by ${cancelOwner.name}` : ""
                  }. It will be free for others to book.`
                : "It will be free for others to book."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep booking</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                confirmedRef.current = true;
                if (cancelTarget) apply(cancelBooking(cancelTarget.id, currentUser.id), "Booking cancelled");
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
