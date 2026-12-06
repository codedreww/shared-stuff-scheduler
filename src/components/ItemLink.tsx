import type { ReactNode } from "react";
import { Package } from "lucide-react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { useApp } from "@/lib/app-context";
import type { Category, Item } from "@/lib/booking";
import { cn } from "@/lib/utils";

/**
 * The item's photo as a small square, or its category icon tile when it has
 * none. Decorative: always show the item's name next to it. Size it with
 * className (default size-9).
 */
export function ItemThumb(props: { item: Item; category?: Category; className?: string }) {
  const { item, category, className } = props;
  if (item.photo) {
    return (
      <img
        src={item.photo}
        alt=""
        draggable={false}
        className={cn(
          "inline-block size-9 shrink-0 rounded-lg object-cover ring-1 ring-foreground/10 ring-inset",
          className,
        )}
      />
    );
  }
  if (category) return <CategoryIcon category={category} className={className} />;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground",
        className,
      )}
    >
      <Package className="size-[55%]" strokeWidth={1.75} />
    </span>
  );
}

/**
 * A button that opens the item's details panel. Wrap the name (in ItemName)
 * and, where they sit together, the thumbnail. Its accessible name is
 * "View details for …".
 */
export function ItemLink(props: { item: Item; className?: string; children: ReactNode }) {
  const { openItem } = useApp();
  return (
    <button
      type="button"
      aria-label={`View details for ${props.item.name}`}
      onClick={() => openItem(props.item.id)}
      className={cn(
        "group/item min-w-0 cursor-pointer rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        props.className,
      )}
    >
      {props.children}
    </button>
  );
}

/** An item's name styled as a link inside ItemLink: underlined faintly, periwinkle on hover. */
export function ItemName(props: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "underline decoration-foreground/25 underline-offset-[3px] transition-colors group-hover/item:text-brand group-hover/item:decoration-brand/60 group-focus-visible/item:text-brand",
        props.className,
      )}
    >
      {props.children}
    </span>
  );
}

/**
 * A thumbnail that also opens the details panel on click or tap. A pointer
 * shortcut only: the item's name next to it is the keyboard route, so it is
 * not a second tab stop.
 */
export function ItemThumbLink(props: { item: Item; category?: Category; className?: string }) {
  const { openItem } = useApp();
  return (
    <span
      aria-hidden="true"
      onClick={() => openItem(props.item.id)}
      className="shrink-0 cursor-pointer rounded-lg transition-opacity hover:opacity-85"
    >
      <ItemThumb item={props.item} category={props.category} className={props.className} />
    </span>
  );
}
