import { useId, useRef, useState, type JSX } from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { DateTimeField } from "@/components/DateTimeField";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApp } from "@/lib/app-context";
import {
  MAX_DAYS,
  bookingPhase,
  freeAlternatives,
  keepDuration,
  mergedRange,
  nights,
  parseSlotKey,
  toDateKey,
  toSlotKey,
  validateBooking,
  validateReturnChange,
} from "@/lib/booking";
import type { Booking, Item } from "@/lib/booking";
import { addBooking, cancelBooking, returnBooking, updateBooking } from "@/lib/store";
import { formatNights, formatRange, formatSlot, formatSpan } from "@/lib/format";
import { draftRange, shiftDate } from "@/lib/timeline";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/**
 * What the booking dialog opens with. With `bookingId` it edits that booking;
 * without, it creates one, pre-filled with whatever is given.
 */
export type BookingDraft = { bookingId?: string; itemId?: string; start?: string; end?: string };

/** One dialog for making and changing bookings. Open while `draft` is not null. */
export function BookingDialog(props: {
  draft: BookingDraft | null;
  onClose(): void;
  /** Called after a new booking (not an edit) is saved. */
  onBooked?(): void;
}): JSX.Element {
  const { draft, onClose, onBooked } = props;

  // Keep showing the last draft while the dialog animates closed, and give
  // the form a fresh key each time a new draft opens so its state resets.
  // Also note what had focus when it opened (callers focus the button or bar
  // that opened it), so focus goes back there on close.
  const [shown, setShown] = useState<{
    draft: BookingDraft;
    key: number;
    opener: Element | null;
  } | null>(null);
  if (draft !== null && draft !== shown?.draft) {
    setShown({ draft, key: (shown?.key ?? 0) + 1, opener: document.activeElement });
  }
  const opener = shown?.opener;

  return (
    <Dialog
      open={draft !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] gap-5 overflow-y-auto sm:max-w-lg"
        finalFocus={() =>
          opener instanceof HTMLElement && opener.isConnected && opener !== document.body
            ? opener
            : true
        }
      >
        {shown && <BookingForm key={shown.key} draft={shown.draft} onDone={onClose} onBooked={onBooked} />}
      </DialogContent>
    </Dialog>
  );
}

type Status =
  | { kind: "ok"; text: string }
  | { kind: "info"; text: string }
  | { kind: "problem"; text: string; alternatives: Item[] }
  /** The times run straight on from your own booking: offer to extend that one instead. */
  | { kind: "extend"; text: string; target: Booking; range: { start: string; end: string } };

/**
 * The form itself. BookingDialog shows it in its own dialog; the item page
 * shows it in place of its details (`backLabel` names the way back).
 */
export function BookingForm(props: {
  draft: BookingDraft;
  onDone(): void;
  onBooked?(): void;
  backLabel?: string;
}) {
  const { draft, onDone, onBooked } = props;
  const { state, currentUser, apply } = useApp();
  const now = useNow();
  const itemLabelId = useId();
  const saveRef = useRef<HTMLButtonElement>(null);

  const existing: Booking | undefined = draft.bookingId
    ? state.bookings.find((b) => b.id === draft.bookingId)
    : undefined;
  const editing = draft.bookingId !== undefined;
  // Already out with you: only the return can change.
  const pickedUp = existing !== undefined && bookingPhase(existing, now) === "active";

  // Initial values: the booking being edited, else the draft, else the next
  // usual slot from today.
  const [initial] = useState(() => {
    const today = toDateKey(now);
    const fallback = draftRange(today, today, now) ?? { start: "", end: "" };
    return {
      itemId: existing?.itemId ?? draft.itemId ?? "",
      start: existing?.start ?? draft.start ?? fallback.start,
      end: existing?.end ?? draft.end ?? fallback.end,
    };
  });
  const [itemId, setItemId] = useState(initial.itemId);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  // Set when Save is pressed while something is wrong, or the save is refused.
  const [nudged, setNudged] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  // Once saved, keep showing the status as it was while the dialog fades out,
  // rather than the new booking clashing with itself.
  const [frozen, setFrozen] = useState<Status | null>(null);

  const item = state.items.find((i) => i.id === itemId);
  const ignoreId = draft.bookingId;
  const status = frozen ?? describeStatus();

  function describeStatus(): Status {
    if (editing && !existing) {
      return { kind: "problem", text: "That booking no longer exists.", alternatives: [] };
    }
    if (!item) return { kind: "info", text: "Choose an item to see if it's free." };

    const request = { itemId, userId: currentUser.id, start, end };
    const check = pickedUp
      ? validateReturnChange(existing, end, state.bookings, state.items, now)
      : validateBooking(request, state.bookings, state.items, now, ignoreId);
    if (check.ok) {
      const length = formatNights(nights(start, end));
      return { kind: "ok", text: `Available · ${length} · ${formatRange(start, end)}` };
    }
    if (check.adjoining && !editing) return describeExtension(check.adjoining, item);

    const alternatives =
      check.conflict || item.status !== "active"
        ? freeAlternatives(request, state.items, state.bookings, ignoreId)
        : [];
    const categoryName = state.categories.find((c) => c.id === item.categoryId)?.name ?? "this category";
    const nextStep = alternatives.length
      ? "Choose other times or switch to a free item."
      : `Nothing else in ${categoryName} is free then, so try other times.`;
    let text = check.reason;
    if (check.conflict) text = `${describeConflict(check.conflict, start)} ${nextStep}`;
    if (item.status !== "active") text = `This item is out of service. ${alternatives.length ? "Switch to a free item." : nextStep}`;
    return { kind: "problem", text, alternatives };
  }

  /**
   * The request runs straight on from your own booking `target`. Offer to
   * extend that one to cover both, or say why it can't be.
   */
  function describeExtension(target: Booking, item: Item): Status {
    const range = mergedRange(target, { start, end }, now);
    const check =
      bookingPhase(target, now) === "active"
        ? validateReturnChange(target, range.end, state.bookings, state.items, now)
        : validateBooking({ ...target, ...range }, state.bookings, state.items, now, target.id);
    const have = `You already have the ${item.name} from ${formatSpan(target.start, target.end)}.`;
    const to =
      range.end !== target.end
        ? `to ${formatSlot(range.end)}`
        : `to start at ${formatSlot(range.start)}`;
    if (check.ok) {
      return { kind: "extend", text: `${have} Extend that booking ${to} instead?`, target, range };
    }
    const why = check.conflict ? describeConflict(check.conflict, range.start) : check.reason;
    return {
      kind: "problem",
      text: `${have} Extending it ${to} isn't possible: ${why} Choose other times.`,
      alternatives: [],
    };
  }

  function describeConflict(conflict: Booking, wantedStart: string): string {
    const who =
      conflict.userId === currentUser.id
        ? "you"
        : (state.users.find((u) => u.id === conflict.userId)?.name ?? "someone else");
    const when =
      conflict.start <= wantedStart
        ? `until ${formatSlot(conflict.end)}`
        : `from ${formatSlot(conflict.start)} to ${formatSlot(conflict.end)}`;
    return `Booked by ${who} ${when}.`;
  }

  function changeStart(date: string, hour: number) {
    const next = toSlotKey(date, hour);
    // Moving the pick-up past the return carries the return along with it.
    if (next >= end) setEnd(keepDuration(start, end, next));
    setStart(next);
    setSaveError(null);
  }

  function changeEnd(date: string, hour: number) {
    setEnd(toSlotKey(date, hour));
    setSaveError(null);
  }

  function save() {
    if (status.kind === "extend") {
      extend(status.target, status.range);
      return;
    }
    if (status.kind !== "ok") {
      setNudged(true);
      return;
    }
    // Once picked up, only the return is sent; the rest stays as it was.
    const changes = pickedUp ? { itemId: existing.itemId, start: existing.start, end } : { itemId, start, end };
    const result = draft.bookingId
      ? updateBooking(draft.bookingId, currentUser.id, changes)
      : addBooking({ ...changes, userId: currentUser.id });
    const itemName = state.items.find((i) => i.id === itemId)?.name ?? "Item";
    const message = pickedUp
      ? `${itemName} now due back ${formatSlot(end)}`
      : `${itemName} ${draft.bookingId ? "booking updated" : "booked"}: ${formatRange(start, end)}`;
    if (apply(result, message)) {
      if (!draft.bookingId) onBooked?.();
      setFrozen(status);
      onDone();
    } else if (!result.ok) {
      setSaveError(result.reason);
    }
  }

  /** Moves your existing booking to cover both its own times and the requested ones. */
  function extend(target: Booking, range: { start: string; end: string }) {
    const result = updateBooking(target.id, currentUser.id, { itemId: target.itemId, ...range });
    const itemName = state.items.find((i) => i.id === target.itemId)?.name ?? "Item";
    const message =
      range.end !== target.end
        ? `${itemName} extended to ${formatSlot(range.end)}`
        : `${itemName} extended to start at ${formatSlot(range.start)}`;
    if (apply(result, message)) {
      onBooked?.();
      setFrozen(status);
      onDone();
    } else if (!result.ok) {
      setSaveError(result.reason);
    }
  }

  function cancel() {
    if (!draft.bookingId) return;
    const done = pickedUp
      ? apply(returnBooking(draft.bookingId, currentUser.id), `${item?.name ?? "Item"} returned`)
      : apply(cancelBooking(draft.bookingId, currentUser.id), "Booking cancelled");
    if (done) {
      setFrozen(status);
      onDone();
    } else {
      setConfirmCancel(false);
    }
  }

  const today = toDateKey(now);
  const startParts = parseSlotKey(start);
  const endParts = parseSlotKey(end);
  const shownText = saveError ?? status.text;
  const shownKind = saveError ? "problem" : status.kind;
  const itemMissing = nudged && !item;

  return (
    <>
      <DialogHeader className="pr-8">
        <DialogTitle>{pickedUp ? "Change return" : editing ? "Edit booking" : "Book an item"}</DialogTitle>
        <DialogDescription>
          {pickedUp
            ? "It's out with you now. Choose when you'll bring it back, on the hour from 07:00 to 19:00."
            : editing
              ? "Move the dates or switch to another item. Pick-up and return are on the hour, 07:00 to 19:00."
              : "Choose an item and when you'll pick it up and bring it back. The desk is open 07:00 to 19:00."}
        </DialogDescription>
      </DialogHeader>

      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="grid gap-1.5">
          <Label id={itemLabelId}>Item</Label>
          <ItemSelect
            labelId={itemLabelId}
            value={itemId}
            invalid={itemMissing}
            disabled={pickedUp}
            onChange={(id) => {
              setItemId(id);
              setSaveError(null);
            }}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <DateTimeField
            label="Pick-up"
            date={startParts.date}
            hour={startParts.hour}
            minDate={today}
            disabled={pickedUp}
            hint={pickedUp ? "Already picked up. You can change the return." : undefined}
            onChange={changeStart}
          />
          <DateTimeField
            label="Return"
            date={endParts.date}
            hour={endParts.hour}
            // Even for a booking already out, the return can only move to today or later.
            minDate={today}
            // No further than the longest loan allows.
            maxDate={shiftDate(startParts.date, MAX_DAYS)}
            onChange={changeEnd}
          />
        </div>

        <div
          aria-live="polite"
          className={cn(
            "rounded-lg border px-3 py-2.5 text-sm",
            shownKind === "ok" && "border-status-free/40 bg-status-free-soft text-foreground",
            shownKind === "info" && "bg-muted/50 text-muted-foreground",
            shownKind === "extend" && "border-brand/35 bg-brand-soft text-foreground",
            shownKind === "problem" && "border-destructive/30 bg-destructive/5 text-foreground",
            nudged && (shownKind === "problem" || shownKind === "info") && "ring-2 ring-destructive/30",
          )}
        >
          <p className="flex items-start gap-2">
            {shownKind === "ok" && (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-free-text" aria-hidden="true" />
            )}
            {shownKind === "info" && <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
            {shownKind === "extend" && <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />}
            {shownKind === "problem" && (
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            )}
            <span>
              {nudged && shownKind !== "ok" && shownKind !== "extend" && (
                <span className="font-medium">{"Can't save yet. "}</span>
              )}
              {shownText}
            </span>
          </p>

          {status.kind === "problem" && !saveError && status.alternatives.length > 0 && (
            <div className="mt-2.5 pl-6">
              <p className="mb-1.5 text-xs text-muted-foreground">Free for these times:</p>
              <ul className="flex flex-wrap gap-1.5">
                {status.alternatives.map((alt) => (
                  <li key={alt.id}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setItemId(alt.id);
                        setNudged(false);
                        setSaveError(null);
                        // This button disappears; Save is the natural next step.
                        saveRef.current?.focus();
                      }}
                    >
                      Switch to {alt.code} {alt.name}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <DialogFooter className="items-stretch sm:items-center">
          {editing && existing && (
            <Button
              type="button"
              variant="ghost"
              className={cn(
                "sm:mr-auto",
                !pickedUp && "text-destructive hover:bg-destructive/10 hover:text-destructive",
              )}
              onClick={() => setConfirmCancel(true)}
            >
              {pickedUp ? "Return now" : "Cancel booking"}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onDone}>
            {props.backLabel ?? "Close"}
          </Button>
          <Button ref={saveRef} type="submit">
            {status.kind === "extend" ? "Extend booking" : editing ? "Save changes" : "Book item"}
          </Button>
        </DialogFooter>
      </form>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pickedUp ? "Return it now?" : "Cancel this booking?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {existing && item && pickedUp
                ? `${item.name}, booked until ${formatSlot(existing.end)}. Your booking ends now and it's free for others to book.`
                : existing && item
                  ? `${item.name}, ${formatRange(existing.start, existing.end)}. It will be free for others to book.`
                  : "It will be free for others to book."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep booking</AlertDialogCancel>
            <AlertDialogAction variant={pickedUp ? "default" : "destructive"} onClick={cancel}>
              {pickedUp ? "Return now" : "Cancel booking"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Items grouped by category, showing code and name. Out-of-service items can't be chosen. */
function ItemSelect(props: {
  labelId: string;
  value: string;
  invalid: boolean;
  disabled?: boolean;
  onChange(itemId: string): void;
}) {
  const { state } = useApp();
  const options = state.items.map((i) => ({ value: i.id, label: `${i.code} · ${i.name}` }));
  const selected = state.items.find((i) => i.id === props.value);
  const category = state.categories.find((c) => c.id === selected?.categoryId);

  return (
    <Select
      items={options}
      value={props.value || null}
      disabled={props.disabled}
      onValueChange={(value) => {
        if (typeof value === "string") props.onChange(value);
      }}
    >
      <SelectTrigger
        aria-labelledby={props.labelId}
        aria-invalid={props.invalid || undefined}
        className="h-9 w-full data-[size=default]:h-9"
      >
        {category && <CategoryIcon category={category} className="size-5 rounded" />}
        <SelectValue placeholder="Choose an item" />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-80">
        {state.categories.map((c) => {
          const items = state.items.filter((i) => i.categoryId === c.id);
          if (items.length === 0) return null;
          return (
            <SelectGroup key={c.id}>
              <SelectLabel className="flex items-center gap-1.5">
                <CategoryIcon category={c} className="size-4 rounded-sm" />
                {c.name}
              </SelectLabel>
              {items.map((i) => (
                <SelectItem key={i.id} value={i.id} disabled={i.status !== "active"}>
                  <span className="font-mono text-xs text-muted-foreground">{i.code}</span>
                  <span>{i.name}</span>
                  {i.status !== "active" && (
                    <span className="text-xs text-muted-foreground">Out of service</span>
                  )}
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
