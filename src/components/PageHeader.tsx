import type { ReactNode } from "react";

/** Title, optional one-line description and optional actions at the top of a page. */
export function PageHeader(props: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{props.title}</h1>
        {props.description && <p className="text-sm text-pretty text-muted-foreground">{props.description}</p>}
      </div>
      {props.actions && <div className="flex shrink-0 flex-wrap gap-2">{props.actions}</div>}
    </header>
  );
}
