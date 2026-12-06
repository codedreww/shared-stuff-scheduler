import { CalendarClock } from "lucide-react";

import { cn } from "@/lib/utils";

/** The logo mark: a periwinkle tile with a calendar-clock. */
export function LogoMark(props: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground shadow-sm ring-1 ring-brand/20",
        props.className,
      )}
    >
      <CalendarClock className="size-[55%]" strokeWidth={2} />
    </span>
  );
}

/** Mark plus the app name, for the sidebar and the phone top bar. */
export function AppLogo(props: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", props.className)}>
      <LogoMark />
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight">Shared Stuff</p>
        <p className="text-xs text-muted-foreground">Loan scheduler</p>
      </div>
    </div>
  );
}
