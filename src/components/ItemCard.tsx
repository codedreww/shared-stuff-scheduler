import { CalendarClock, MapPin } from "lucide-react";

import { ItemLink, ItemName, ItemThumb } from "@/components/ItemLink";
import { StatusDot } from "@/components/StatusDot";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { nextBooking } from "@/lib/booking";
import type { Booking, Category, Item, User } from "@/lib/booking";
import { formatRange, formatSlot } from "@/lib/format";
import { itemNow } from "@/lib/summary";
import { cn } from "@/lib/utils";

/**
 * An item on small screens: what it is, whether it's free now, what's next,
 * and one button that opens its page: the next seven days, who has it booked,
 * and booking it.
 */
export function ItemCard(props: {
  item: Item;
  category: Category;
  bookings: Booking[];
  users: User[];
  now: Date;
  currentUserId: string;
  /** False for admins, who see the bookings but can't make one. */
  canBook: boolean;
}) {
  const { item, category, bookings, users, now, currentUserId } = props;
  const { openItem } = useApp();
  const inService = item.status === "active";
  const status = itemNow(item, bookings, now);
  const next = nextBooking(item.id, bookings, now);
  const nameOf = (b: Booking) =>
    b.userId === currentUserId ? "You" : (users.find((u) => u.id === b.userId)?.name ?? "Someone");

  let statusText = "Free now";
  if (status.kind === "off") statusText = "Out of service";
  else if (status.kind === "out") {
    const who = status.booking.userId === currentUserId ? " · with you" : "";
    statusText = `Out until ${formatSlot(status.booking.end)}${who}`;
  }

  return (
    <article className="flex flex-col gap-3 py-4">
      <div className="flex items-start gap-3">
        <ItemLink item={item} className="flex min-w-0 flex-1 items-start gap-3">
          <ItemThumb item={item} category={category} className={cn("size-12", !inService && "opacity-60")} />
          <span className="min-w-0 flex-1">
            <ItemName className="font-medium leading-snug">{item.name}</ItemName>
            {item.location && (
              <span className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{item.location}</span>
              </span>
            )}
          </span>
        </ItemLink>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {item.code}
        </span>
      </div>

      <div className="space-y-1 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <StatusDot tone={status.kind} />
          {statusText}
        </p>
        {next && (
          <p className="flex items-start gap-2 text-muted-foreground">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Next: {nameOf(next)}, {formatRange(next.start, next.end)}
            </span>
          </p>
        )}
      </div>

      <Button
        variant="outline"
        className="h-9 w-full"
        aria-label={`${props.canBook && inService ? "See bookings and book" : "See bookings for"} ${item.name}`}
        onClick={() => openItem(item.id, "availability")}
      >
        {props.canBook && inService ? "See bookings & book" : "See bookings"}
      </Button>
    </article>
  );
}
