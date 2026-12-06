import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A quiet dashed panel for a list with nothing in it, inviting the next step. */
export function EmptyState(props: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Less padding, for panels inside a dashboard column. */
  compact?: boolean;
}) {
  const Icon = props.icon;
  return (
    <div
      className={cn(
        "flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 text-center",
        props.compact ? "py-8" : "py-14",
      )}
    >
      <span className="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h3 className="font-medium">{props.title}</h3>
      {props.children && (
        <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">{props.children}</p>
      )}
      {props.action && <div className="mt-4">{props.action}</div>}
    </div>
  );
}
