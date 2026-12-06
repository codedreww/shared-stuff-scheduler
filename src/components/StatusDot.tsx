import type { ReactNode } from "react";

import { statusDotClasses, type StatusTone } from "@/lib/colors";
import { cn } from "@/lib/utils";

/** A small dot in a status hue. Decorative: always put the status in words next to it. */
export function StatusDot(props: { tone: StatusTone; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", statusDotClasses[props.tone], props.className)}
    />
  );
}

/** A quiet pill: coloured dot, then the status in plain text. */
export function StatusBadge(props: { tone: StatusTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center gap-1.5 rounded-full border bg-card px-2 text-xs font-medium whitespace-nowrap text-foreground",
        props.className,
      )}
    >
      <StatusDot tone={props.tone} className="size-1.5" />
      {props.children}
    </span>
  );
}
