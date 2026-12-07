import { useState, type ComponentProps } from "react";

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
import { useApp } from "@/lib/app-context";
import { bookingPhase } from "@/lib/booking";
import type { Booking } from "@/lib/booking";
import { formatRange, formatSlot } from "@/lib/format";
import { cancelBooking, returnBooking } from "@/lib/store";
import { useNow } from "@/lib/use-now";

/**
 * What ending a booking is called. One that is out is returned early (it
 * stays in the history, ending now); one not picked up yet is cancelled.
 */
export function endBookingLabel(booking: Booking, now: Date, own: boolean, short = false): string {
  if (bookingPhase(booking, now) === "active") return own ? "Return now" : "Mark returned";
  return short ? "Cancel" : "Cancel booking";
}

/** Asks before ending a booking, then returns or cancels it. Open while `booking` is not null. */
export function EndBookingDialog(props: {
  booking: Booking | null;
  onClose(): void;
  /** Called once the person confirms, before the booking changes. */
  onConfirm?(booking: Booking): void;
  /** Called after it has been returned or cancelled. */
  onEnded?(): void;
  finalFocus?: ComponentProps<typeof AlertDialogContent>["finalFocus"];
}) {
  const { state, currentUser, apply } = useApp();
  const now = useNow();

  // Keep the last booking's wording while the dialog animates closed.
  const [shown, setShown] = useState<{ booking: Booking; returning: boolean } | null>(null);
  if (props.booking !== null && props.booking !== shown?.booking) {
    setShown({ booking: props.booking, returning: bookingPhase(props.booking, now) === "active" });
  }

  const booking = shown?.booking;
  const returning = shown?.returning ?? false;
  const item = booking && state.items.find((i) => i.id === booking.itemId);
  const owner = booking && state.users.find((u) => u.id === booking.userId);
  const own = booking?.userId === currentUser.id;
  const itemName = item?.name ?? "Removed item";

  let title = "Cancel this booking?";
  let description = "It will be free for others to book.";
  if (booking && returning) {
    title = own ? "Return it now?" : "Mark it as returned?";
    description = `${itemName}, ${own ? "booked" : `out with ${owner?.name ?? "someone"}`} until ${formatSlot(booking.end)}. ${
      own ? "Your" : "Their"
    } booking ends now and it's free for others to book.`;
  } else if (booking) {
    description = `${itemName}, ${formatRange(booking.start, booking.end)}${
      owner && !own ? `, booked by ${owner.name}` : ""
    }. It will be free for others to book.`;
  }

  return (
    <AlertDialog
      open={props.booking !== null}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <AlertDialogContent finalFocus={props.finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep booking</AlertDialogCancel>
          <AlertDialogAction
            variant={returning ? "default" : "destructive"}
            onClick={() => {
              if (booking) {
                props.onConfirm?.(booking);
                const done = returning
                  ? apply(returnBooking(booking.id, currentUser.id), `${itemName} returned`)
                  : apply(cancelBooking(booking.id, currentUser.id), "Booking cancelled");
                if (done) props.onEnded?.();
              }
              props.onClose();
            }}
          >
            {booking ? endBookingLabel(booking, now, own) : "Cancel booking"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
