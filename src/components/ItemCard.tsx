import { CalendarClock, CalendarRange, MapPin } from "lucide-react";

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
 * and two buttons: See bookings (its details, at the next seven days) and Book.
 */
export function ItemCard(props: {
  item: Item;
  category: Category;
  bookings: Booking[];
  users: User[];
  now: Date;
  currentUserId: string;
  onBook(returnFocus: HTMLElement): void;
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
    <article className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs", !inService && "bg-muted/30")}>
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
        <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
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

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className="h-9 w-full"
          aria-label={`See bookings for ${item.name}`}
          onClick={() => openItem(item.id, "availability")}
        >
          <CalendarRange data-icon="inline-start" aria-hidden="true" />
          See bookings
        </Button>
        <Button
          className="h-9 w-full"
          disabled={!inService}
          aria-label={inService ? `Book ${item.name}` : `${item.name} is out of service`}
          onClick={(event) => props.onBook(event.currentTarget)}
        >
          {inService ? "Book" : "Out of service"}
        </Button>
      </div>
    </article>
  );
}
