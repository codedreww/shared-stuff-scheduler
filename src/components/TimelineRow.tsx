import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { TriangleAlert } from "lucide-react";

import { endBookingLabel } from "@/components/EndBookingDialog";

import type { BookingDraft } from "@/components/BookingDialog";
import { ItemLink, ItemName, ItemThumb } from "@/components/ItemLink";
import { StatusDot } from "@/components/StatusDot";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { bookingPhase, isItemFree, nights, parseSlotKey, toDateKey } from "@/lib/booking";
import type { Booking, Category, Item, User } from "@/lib/booking";
import { formatNights, formatRange, formatShortSlot, initials } from "@/lib/format";
import { barFor, draftRange, slotAt } from "@/lib/timeline";
import { cn } from "@/lib/utils";

export const WEEK_DAYS = 7;

/** What a row needs to know about the week and the person looking at it. */
export type RowContext = {
  weekStart: string;
  days: string[]; // the seven date keys of the week
  now: Date;
  nowPct: number | null; // where the "now" line sits, or null when today is not in view
  currentUserId: string;
  isAdmin: boolean;
  canBook: boolean; // false for admins, who manage bookings but hold none
  users: Map<string, User>;
  editHintId: string; // id of the text that says Enter edits your booking
  onCreate(draft: BookingDraft, returnFocus: HTMLElement | null): void;
  onBook(itemId: string, returnFocus: HTMLElement | null): void; // the row's Book button
  onEdit(bookingId: string, returnFocus: HTMLElement | null): void;
  onCancel(booking: Booking, returnFocus: HTMLElement | null): void;
};

/** One item across the week: its name on the left, its bookings as bars on the right. */
export function TimelineRow(props: {
  item: Item;
  category: Category;
  bookings: Booking[]; // all of this item's bookings, in view or not
  ctx: RowContext;
}) {
  const { item, category, bookings, ctx } = props;
  const { weekStart, days, now } = ctx;
  const today = toDateKey(now);
  const bookable = item.status === "active";
  // Whether this person can start a booking on this row.
  const creatable = bookable && ctx.canBook;

  const trackRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLButtonElement>(null);
  const pointerType = useRef<string>("mouse");
  const dragPointer = useRef<number | null>(null);
  const [drag, setDrag] = useState<{ from: string; to: string } | null>(null);

  /** The date under a pointer position, via slotAt. */
  function dateAt(clientX: number): string {
    const rect = trackRef.current!.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    return parseSlotKey(slotAt(pct, weekStart, WEEK_DAYS)).date;
  }

  /**
   * True for events that should not start a booking: on a bar, or from a
   * bar's popover (portalled elsewhere in the page, but React still bubbles
   * its events up through this row).
   */
  function isOnBar(target: EventTarget): boolean {
    if (!(target instanceof Node) || !trackRef.current?.contains(target)) return true;
    return target instanceof Element && target.closest("[data-bar]") !== null;
  }

  function create(from: string, to: string) {
    const range = draftRange(from, to, now);
    if (range) ctx.onCreate({ itemId: item.id, ...range }, bookRef.current);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    pointerType.current = event.pointerType;
    // Touch scrolls the page and is handled as a tap in onClick instead.
    if (!creatable || event.pointerType === "touch" || event.button !== 0) return;
    if (isOnBar(event.target)) return;
    const date = dateAt(event.clientX);
    if (date < today) return; // past days can't be booked
    event.preventDefault(); // no text selection while dragging
    event.currentTarget.setPointerCapture(event.pointerId);
    dragPointer.current = event.pointerId;
    setDrag({ from: date, to: date });
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointer.current !== event.pointerId || !drag) return;
    const date = dateAt(event.clientX);
    if (date !== drag.to) setDrag({ ...drag, to: date });
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragPointer.current !== event.pointerId || !drag) return;
    dragPointer.current = null;
    setDrag(null);
    create(drag.from, dateAt(event.clientX));
  }

  function endDrag() {
    dragPointer.current = null;
    setDrag(null);
  }

  const preview = drag ? draftRange(drag.from, drag.to, now) : null;
  const previewBar = preview ? barFor(preview, weekStart, WEEK_DAYS) : null;
  // Checked against every booking, so a return past the range still clashes.
  const previewClash = preview ? !isItemFree(item.id, preview.start, preview.end, bookings) : false;
  const visible = bookings.filter((b) => barFor(b, weekStart, WEEK_DAYS));

  return (
    <div
      role="row"
      className="group/row col-span-2 grid grid-cols-subgrid border-t"
    >
      <div
        role="rowheader"
        className="sticky left-0 z-40 flex min-w-0 items-center gap-2 border-r bg-background py-2 pr-2 pl-1"
      >
        {/* Long names and places wrap onto a second line rather than being cut off. */}
        <div className="min-w-0 flex-1" title={[item.name, item.code, item.location].filter(Boolean).join(" · ")}>
          <ItemLink item={item} className="flex w-full items-center gap-2.5 py-0.5">
            <ItemThumb item={item} category={category} className={cn("size-8 rounded-md", !bookable && "opacity-60")} />
            <span className="min-w-0 flex-1">
              <ItemName
                className={cn("line-clamp-2 text-sm leading-snug font-medium", !bookable && "text-muted-foreground")}
              >
                {item.name}
              </ItemName>
              <span className="line-clamp-2 text-xs text-muted-foreground">
                <span className="font-mono">{item.code}</span>
                {item.location && <> · {item.location}</>}
              </span>
            </span>
          </ItemLink>
          {!bookable && (
            <p className="mt-0.5 flex items-center gap-1.5 pl-10.5 text-xs font-medium text-status-off-text">
              <StatusDot tone="off" className="size-1.5" />
              Out of service
            </p>
          )}
        </div>
        {creatable && (
          <Button
            ref={bookRef}
            variant="outline"
            size="sm"
            // Shown on hover, or while tabbing with the keyboard; always on touch.
            className="keyboard:group-focus-within/row:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/row:opacity-100"
            data-book-item={item.id}
            aria-label={`Book ${item.name}`}
            onClick={(event) => ctx.onBook(item.id, event.currentTarget)}
          >
            Book
          </Button>
        )}
      </div>

      <div
        role="cell"
        ref={trackRef}
        className={cn(
          "relative min-h-14 touch-pan-y select-none",
          creatable ? "cursor-cell" : bookable ? "cursor-default" : "cursor-not-allowed",
          !bookable &&
            "bg-[repeating-linear-gradient(135deg,var(--border)_0_1px,transparent_1px_8px)]",
        )}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onClick={(event) => {
          // Taps on touch screens; mouse and pen go through the pointer handlers.
          if (pointerType.current !== "touch" || !creatable || isOnBar(event.target)) return;
          const date = dateAt(event.clientX);
          if (date >= today) create(date, date);
        }}
      >
        {days.map((day, i) => (
          <div
            key={day}
            aria-hidden="true"
            className={cn(
              "absolute inset-y-0",
              i > 0 && "border-l",
              // Past days can't be booked: a faint wash, and no hover.
              day < today && "cursor-default bg-foreground/[0.025]",
              creatable && day >= today && !drag && "hover:bg-foreground/[0.04]",
            )}
            style={{ left: `${(i * 100) / WEEK_DAYS}%`, width: `${100 / WEEK_DAYS}%` }}
          />
        ))}

        {ctx.nowPct !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2 bg-destructive/80"
            style={{ left: `${ctx.nowPct}%` }}
          />
        )}

        {visible.map((booking) => (
          <BookingBar key={booking.id} booking={booking} item={item} ctx={ctx} />
        ))}

        {preview && previewBar && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-y-1.5 z-30 flex items-center overflow-hidden rounded-md border-2 border-dashed px-2 text-xs font-medium whitespace-nowrap",
              previewClash
                ? "border-destructive bg-destructive/10 text-destructive"
                : "border-brand bg-brand-soft text-brand",
            )}
            style={{ left: `${previewBar.leftPct}%`, width: `${previewBar.widthPct}%` }}
          >
            {previewClash ? "Clashes with a booking" : formatNights(nights(preview.start, preview.end))}
          </div>
        )}
      </div>
    </div>
  );
}

/** One booking as a bar. Hover or click shows the details; your own can be edited (once out, only the return). */
function BookingBar(props: { booking: Booking; item: Item; ctx: RowContext }) {
  const { booking, item, ctx } = props;
  const [open, setOpen] = useState(false);
  const barRef = useRef<HTMLButtonElement>(null);

  const bar = barFor(booking, ctx.weekStart, WEEK_DAYS);
  if (!bar) return null;

  const mine = booking.userId === ctx.currentUserId;
  const user = ctx.users.get(booking.userId);
  const name = mine ? "You" : (user?.name ?? "Someone");
  const phase = bookingPhase(booking, ctx.now);
  // Your own booking can be changed until it ends; once out, only its return.
  const editable = mine && ctx.canBook && phase !== "past";
  const cancellable = (mine || ctx.isAdmin) && phase !== "past";
  const range = formatRange(booking.start, booking.end);
  const outOfService = item.status !== "active";

  function edit() {
    setOpen(false);
    ctx.onEdit(booking.id, barRef.current);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        ref={barRef}
        openOnHover
        delay={250}
        closeDelay={100}
        data-bar=""
        aria-label={`${item.name}, ${name}, ${range}`}
        aria-describedby={editable ? ctx.editHintId : undefined}
        onDoubleClick={editable ? edit : undefined}
        onClick={(event) => {
          // Enter, Space or a screen reader's click (no mouse clicks counted)
          // goes straight to editing your own booking.
          if (editable && event.detail === 0) {
            event.preventBaseUIHandler();
            edit();
          }
        }}
        className={cn(
          // A tinted fill with a solid left edge: yours in the accent, others neutral.
          "@container absolute inset-y-1.5 z-20 flex min-w-1.5 cursor-pointer items-center overflow-hidden rounded-md border-l-[3px] text-left text-foreground outline-none transition-colors",
          "focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
          mine
            ? "border-brand bg-brand/30 hover:bg-brand/40 data-popup-open:bg-brand/40"
            : "border-foreground/35 bg-foreground/[0.07] hover:bg-foreground/[0.11] data-popup-open:bg-foreground/[0.11]",
          phase === "past" && "opacity-55",
          bar.clippedStart && "rounded-l-none",
          bar.clippedEnd && "rounded-r-none",
        )}
        style={{ left: `${bar.leftPct}%`, width: `calc(${bar.widthPct}% - 2px)` }}
      >
        <span className="hidden w-full min-w-0 flex-col px-px leading-tight @min-[0.9rem]:flex @min-[2rem]:px-1.5">
          <span className="flex min-w-0 items-center gap-1 text-xs font-medium">
            {outOfService && (
              <TriangleAlert className="hidden size-3 shrink-0 @min-[2rem]:block" aria-hidden="true" />
            )}
            {/* Narrower bars show "You" or initials rather than a clipped name; the narrowest, small initials. */}
            <span className="hidden truncate @min-[5.5rem]:inline">{name}</span>
            <span className="hidden truncate @min-[2rem]:inline @min-[5.5rem]:hidden">
              {mine ? "You" : initials(name)}
            </span>
            <span className="overflow-hidden text-[10px] whitespace-nowrap @min-[2rem]:hidden">
              {initials(user?.name ?? name)}
            </span>
          </span>
          <span className="hidden truncate text-[11px] opacity-80 @min-[9rem]:block">
            {formatShortSlot(booking.start)} – {formatShortSlot(booking.end)}
          </span>
        </span>
      </PopoverTrigger>

      <PopoverContent side="top" className="w-auto max-w-72 min-w-56 gap-3 p-3">
        <div className="flex items-center gap-2.5">
          {user && <UserAvatar user={user} size="sm" />}
          <div className="min-w-0">
            <p className="truncate font-medium">{mine ? "Your booking" : `Booked by ${name}`}</p>
            <p className="text-xs text-muted-foreground">{range}</p>
          </div>
        </div>
        {outOfService && phase !== "past" && (
          <p className="flex items-start gap-1.5 text-xs text-status-off-text">
            <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            This item is out of service. Check with the desk before pick-up.
          </p>
        )}
        {(editable || cancellable) && (
          <div className="flex flex-wrap gap-2">
            {editable && (
              <Button variant="outline" size="sm" onClick={edit}>
                {phase === "active" ? "Change return" : "Edit booking"}
              </Button>
            )}
            {cancellable && (
              <Button
                variant={phase === "active" ? "outline" : "destructive"}
                size="sm"
                onClick={() => {
                  setOpen(false);
                  ctx.onCancel(booking, barRef.current);
                }}
              >
                {endBookingLabel(booking, ctx.now, mine)}
              </Button>
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
