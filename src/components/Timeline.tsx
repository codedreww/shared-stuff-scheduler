import { useId, useMemo } from "react";
import { format } from "date-fns";

import type { BookingDraft } from "@/components/BookingDialog";
import { CategoryIcon } from "@/components/CategoryIcon";
import { TimelineRow, WEEK_DAYS, type RowContext } from "@/components/TimelineRow";
import { toDateKey } from "@/lib/booking";
import type { Booking, Category, Item, User } from "@/lib/booking";
import { dateKeyToDate, formatWeekRange } from "@/lib/format";
import { barFor } from "@/lib/timeline";
import { cn } from "@/lib/utils";

export type TimelineGroup = { category: Category; items: Item[] };

/**
 * The week at a glance: one row per item, grouped by category, seven day
 * columns from `weekStart` (a Monday), bars for bookings and a "now" line.
 */
export function Timeline(props: {
  weekStart: string;
  groups: TimelineGroup[];
  bookings: Booking[];
  users: User[];
  now: Date;
  currentUserId: string;
  isAdmin: boolean;
  onCreate(draft: BookingDraft, returnFocus: HTMLElement | null): void;
  onBook(itemId: string, returnFocus: HTMLElement | null): void;
  onEdit(bookingId: string, returnFocus: HTMLElement | null): void;
  onCancel(booking: Booking, returnFocus: HTMLElement | null): void;
}) {
  const { weekStart, groups, bookings, users, now } = props;
  const editHintId = useId();
  const today = toDateKey(now);

  const days = useMemo(() => {
    const first = dateKeyToDate(weekStart);
    return Array.from({ length: WEEK_DAYS }, (_, i) =>
      toDateKey(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)),
    );
  }, [weekStart]);

  const todayIndex = days.indexOf(today);
  const nowPct =
    todayIndex === -1
      ? null
      : ((todayIndex * 24 + now.getHours() + now.getMinutes() / 60) / (WEEK_DAYS * 24)) * 100;

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  // Only the bookings that show somewhere in this week, by item.
  const byItem = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of bookings) {
      if (!barFor(b, weekStart, WEEK_DAYS)) continue;
      const list = map.get(b.itemId) ?? [];
      list.push(b);
      map.set(b.itemId, list);
    }
    return map;
  }, [bookings, weekStart]);

  const ctx: RowContext = {
    weekStart,
    days,
    now,
    nowPct,
    currentUserId: props.currentUserId,
    isAdmin: props.isAdmin,
    users: userMap,
    editHintId,
    onCreate: props.onCreate,
    onBook: props.onBook,
    onEdit: props.onEdit,
    onCancel: props.onCancel,
  };

  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
      <span id={editHintId} hidden>
        Press Enter to edit your booking.
      </span>
      <div
        role="table"
        aria-label={`Bookings for the week of ${formatWeekRange(weekStart)}`}
        className="grid min-w-fit grid-cols-[16rem_minmax(38rem,1fr)]"
      >
        <div role="row" className="col-span-2 grid grid-cols-subgrid">
          <div
            role="columnheader"
            className="sticky left-0 z-20 flex items-end border-r bg-card px-3 pb-2 text-xs font-medium text-muted-foreground"
          >
            Item
          </div>
          <div className="relative grid grid-cols-7">
            {days.map((day, i) => {
              const date = dateKeyToDate(day);
              const isToday = day === today;
              return (
                <div
                  key={day}
                  role="columnheader"
                  aria-current={isToday ? "date" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-0.5 py-2 text-xs",
                    i > 0 && "border-l border-border/70",
                    day < today && "bg-muted/70 text-muted-foreground dark:bg-black/25",
                    isToday && "bg-primary/[0.05]",
                  )}
                >
                  <span className={cn("font-medium uppercase tracking-wide text-muted-foreground", isToday && "text-primary")}>
                    {format(date, "EEE")}
                  </span>
                  <span
                    className={cn(
                      "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm font-semibold tabular-nums",
                      isToday && "bg-primary text-primary-foreground",
                    )}
                  >
                    {format(date, "d")}
                  </span>
                  <span className="sr-only">
                    {format(date, "MMMM")}
                    {isToday && ", today"}
                  </span>
                </div>
              );
            })}
            {nowPct !== null && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-destructive"
                style={{ left: `${nowPct}%` }}
              />
            )}
          </div>
        </div>

        {groups.map(({ category, items }) => (
          <div key={category.id} role="rowgroup" className="col-span-2 grid grid-cols-subgrid">
            <div role="row" className="col-span-2 grid grid-cols-subgrid border-t bg-muted/40">
              <div
                role="rowheader"
                aria-colspan={2}
                className="col-span-2 px-3 py-1.5"
              >
                <span className="sticky left-3 inline-flex items-center gap-2">
                  <CategoryIcon category={category} className="size-6 rounded-md" />
                  <span className="text-sm font-semibold">{category.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {items.length} {items.length === 1 ? "item" : "items"}
                  </span>
                </span>
              </div>
            </div>
            {items.map((item) => (
              <TimelineRow
                key={item.id}
                item={item}
                category={category}
                bookings={byItem.get(item.id) ?? []}
                ctx={ctx}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
