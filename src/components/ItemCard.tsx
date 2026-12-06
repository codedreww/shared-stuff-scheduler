import { CalendarClock, MapPin } from "lucide-react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { Button } from "@/components/ui/button";
import { currentBooking, nextBooking } from "@/lib/booking";
import type { Booking, Category, Item, User } from "@/lib/booking";
import { formatRange, formatSlot } from "@/lib/format";
import { cn } from "@/lib/utils";

/** An item on small screens: what it is, whether it's free now, what's next, and a Book button. */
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
  const inService = item.status === "active";
  const out = currentBooking(item.id, bookings, now);
  const next = nextBooking(item.id, bookings, now);
  const nameOf = (b: Booking) =>
    b.userId === currentUserId ? "You" : (users.find((u) => u.id === b.userId)?.name ?? "Someone");

  let status: { text: string; tone: "free" | "out" | "off" };
  if (!inService) status = { text: "Out of service", tone: "off" };
  else if (out) {
    const who = out.userId === currentUserId ? " · with you" : "";
    status = { text: `Out until ${formatSlot(out.end)}${who}`, tone: "out" };
  } else status = { text: "Free now", tone: "free" };

  return (
    <article className={cn("flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs", !inService && "bg-muted/30")}>
      <div className="flex items-start gap-3">
        <CategoryIcon category={category} className={cn("size-10", !inService && "opacity-60")} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium leading-snug">{item.name}</h3>
            <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
              {item.code}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{item.location}</span>
          </p>
        </div>
      </div>

      <div className="space-y-1 text-sm">
        <p className="flex items-center gap-2 font-medium">
          <span
            aria-hidden="true"
            className={cn(
              "size-2 shrink-0 rounded-full",
              status.tone === "free" && "bg-primary",
              status.tone === "out" && "bg-cat-orange",
              status.tone === "off" && "bg-muted-foreground",
            )}
          />
          {status.text}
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
        disabled={!inService}
        aria-label={inService ? `Book ${item.name}` : `${item.name} is out of service`}
        onClick={(event) => props.onBook(event.currentTarget)}
      >
        {inService ? "Book" : "Out of service"}
      </Button>
    </article>
  );
}
