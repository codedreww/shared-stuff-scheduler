import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** A quiet dashed panel that marks where a feature will appear. */
export function Placeholder(props: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  const Icon = props.icon;
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed bg-card/50 px-6 py-12 text-center">
      <span className="mb-4 inline-flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="size-5" />
      </span>
      <h2 className="font-medium">{props.title}</h2>
      <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">{props.children}</p>
    </div>
  );
}

/** A small figure with a label, for summary rows. */
export function Stat(props: { label: string; value: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs">
      {props.icon}
      <div className="min-w-0">
        <p className="text-2xl font-semibold tabular-nums tracking-tight">{props.value}</p>
        <p className="truncate text-sm text-muted-foreground">{props.label}</p>
      </div>
    </div>
  );
}
