import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A figure with a label and an icon, for the summary row at the top of a page. */
export function StatTile(props: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  /** Draws the eye, e.g. when something is due back soon. */
  tone?: "default" | "warning";
  hint?: ReactNode;
}) {
  const Icon = props.icon;
  const warning = props.tone === "warning";
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-xs sm:p-4">
      <span
        aria-hidden="true"
        className={cn(
          "hidden size-10 shrink-0 items-center justify-center rounded-lg sm:inline-flex",
          warning ? "bg-cat-orange-soft text-cat-orange" : "bg-primary/10 text-primary",
        )}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-semibold tabular-nums tracking-tight sm:text-2xl">{props.value}</p>
        <p className="text-xs leading-snug text-muted-foreground sm:text-sm">{props.label}</p>
        {props.hint && <p className="mt-0.5 text-xs font-medium text-cat-orange">{props.hint}</p>}
      </div>
    </div>
  );
}
