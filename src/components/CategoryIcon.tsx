import type { JSX } from "react";
import {
  Camera,
  Car,
  Laptop,
  Package,
  Projector,
  SatelliteDish,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { textColorClasses } from "@/lib/colors";
import type { Category, CategoryIcon as CategoryIconName } from "@/lib/booking";

const ICONS: Record<CategoryIconName, LucideIcon> = {
  car: Car,
  projector: Projector,
  satellite: SatelliteDish,
  box: Package,
  laptop: Laptop,
  camera: Camera,
  wrench: Wrench,
};

/**
 * The category's icon in a small neutral tile. Only the icon carries the
 * category's colour, so a page of them stays quiet.
 * Decorative: always show the category or item name next to it. Size the
 * tile with className (default size-9); the icon scales with it.
 */
export function CategoryIcon(props: { category: Category; className?: string }): JSX.Element {
  const { category, className } = props;
  const Icon = ICONS[category.icon] ?? Package;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted",
        textColorClasses[category.color] ?? textColorClasses.blue,
        className,
      )}
    >
      <Icon className="size-[55%]" strokeWidth={1.75} />
    </span>
  );
}
