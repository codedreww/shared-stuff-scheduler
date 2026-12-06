import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { format } from "date-fns";
import { CalendarDays } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CLOSE_HOUR, OPEN_HOUR, toDateKey } from "@/lib/booking";
import { dateKeyToDate, formatDay, formatHour } from "@/lib/format";
import { cn } from "@/lib/utils";

const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);
const HOUR_ITEMS = HOURS.map((hour) => ({ value: hour, label: formatHour(hour) }));

/**
 * A date (calendar in a popover) and an hour (07:00 to 19:00) side by side,
 * under one label. Days before `minDate` or after `maxDate` cannot be picked.
 */
export function DateTimeField(props: {
  label: string;
  date: string;
  hour: number;
  minDate: string;
  /** The last day that can be picked, if there is one. */
  maxDate?: string;
  invalid?: boolean;
  /** Shows the value but stops it being changed, e.g. a pick-up that has passed. */
  disabled?: boolean;
  /** A short note under the controls. */
  hint?: string;
  onChange(date: string, hour: number): void;
}) {
  const { label, date, hour, minDate, maxDate, invalid, disabled, hint, onChange } = props;
  const hintId = useId();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);
  const selected = dateKeyToDate(date);

  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex gap-2">
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="outline"
                aria-label={`${label} date, ${formatDay(date)}`}
                aria-invalid={invalid || undefined}
                aria-describedby={hint ? hintId : undefined}
                disabled={disabled}
                className="h-9 min-w-0 flex-1 justify-start gap-2 px-3 font-normal"
              />
            }
          >
            <CalendarDays className="text-muted-foreground" aria-hidden="true" />
            <span className="truncate">{format(selected, "EEE d MMM")}</span>
          </PopoverTrigger>
          {/* Focus starts on the chosen day, so arrow keys work at once. */}
          <PopoverContent
            ref={calendarRef}
            align="start"
            className="w-auto p-0"
            initialFocus={() =>
              calendarRef.current?.querySelector<HTMLElement>('button[data-selected-single="true"]') ??
              true
            }
          >
            <Calendar
              components={{ DayButton: FocusingDayButton }}
              mode="single"
              selected={selected}
              defaultMonth={selected}
              weekStartsOn={1}
              disabled={[
                { before: dateKeyToDate(minDate) },
                ...(maxDate ? [{ after: dateKeyToDate(maxDate) }] : []),
              ]}
              onSelect={(day) => {
                if (!day) return;
                onChange(toDateKey(day), hour);
                setCalendarOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>

        <Select
          items={HOUR_ITEMS}
          value={hour}
          disabled={disabled}
          onValueChange={(value) => {
            if (typeof value === "number") onChange(date, value);
          }}
        >
          <SelectTrigger
            aria-label={`${label} time`}
            aria-invalid={invalid || undefined}
            aria-describedby={hint ? hintId : undefined}
            className={cn("h-9 w-24 shrink-0 tabular-nums data-[size=default]:h-9")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {HOUR_ITEMS.map((option) => (
              <SelectItem key={option.value} value={option.value} className="tabular-nums">
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </fieldset>
  );
}

/**
 * The calendar's day button, plus moving real focus to the day the calendar
 * marks as focused. The stock button keeps a ref for this but never attaches
 * it, so arrow keys would otherwise move only the highlight.
 */
function FocusingDayButton(props: ComponentProps<typeof CalendarDayButton>) {
  const ref = useRef<HTMLButtonElement>(null);
  const focused = props.modifiers.focused;
  useEffect(() => {
    if (focused) ref.current?.focus();
  }, [focused]);
  // Its props type leaves out ref, but React 19 passes it through to the button.
  const withRef = { ...props, ref };
  return <CalendarDayButton {...withRef} />;
}
