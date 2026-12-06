import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A quiet note for a list with nothing in it, inviting the next step. */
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
        "flex flex-col items-center border-y px-6 text-center",
        props.compact ? "py-8" : "py-14",
      )}
    >
      <Icon className="mb-3 size-5 text-muted-foreground" aria-hidden="true" />
      <h3 className="font-medium">{props.title}</h3>
      {props.children && (
        <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">{props.children}</p>
      )}
      {props.action && <div className="mt-4">{props.action}</div>}
    </div>
  );
}
