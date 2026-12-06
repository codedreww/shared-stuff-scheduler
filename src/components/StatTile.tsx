import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { StatusDot } from "@/components/StatusDot";
import { statusSoftClasses, statusTextClasses, type StatusTone } from "@/lib/colors";
import { cn } from "@/lib/utils";

/**
 * A figure with a label and an icon, for the summary row at the top of a
 * page. Each tile takes the hue of what it counts, so tiles side by side
 * read as different things at a glance.
 */
export function StatTile(props: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: StatusTone;
  /** A short warning under the label, e.g. when something is due back soon. */
  hint?: ReactNode;
  hintTone?: StatusTone;
}) {
  const Icon = props.icon;
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-xs sm:p-4">
      <span
        aria-hidden="true"
        className={cn(
          "hidden size-10 shrink-0 items-center justify-center rounded-lg sm:inline-flex",
          statusSoftClasses[props.tone],
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-xl font-semibold tabular-nums tracking-tight sm:text-2xl">
          {/* Phones hide the icon tile, so a dot carries the hue there. */}
          <StatusDot tone={props.tone} className="sm:hidden" />
          {props.value}
        </p>
        <p className="text-xs leading-snug text-muted-foreground sm:text-sm">{props.label}</p>
        {props.hint && (
          <p className={cn("mt-0.5 text-xs font-medium", statusTextClasses[props.hintTone ?? props.tone])}>
            {props.hint}
          </p>
        )}
      </div>
    </div>
  );
}
