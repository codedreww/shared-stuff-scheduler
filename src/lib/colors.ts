// Tailwind classes for the category colours. Written out in full so
// Tailwind can find them; the colours themselves live in index.css.

import type { CategoryColor } from "@/lib/booking";

export const CATEGORY_COLORS: CategoryColor[] = ["blue", "violet", "orange", "pink", "green"];

/** Tinted background with matching foreground, for icon tiles and avatars. */
export const softColorClasses: Record<CategoryColor, string> = {
  blue: "bg-cat-blue-soft text-cat-blue",
  violet: "bg-cat-violet-soft text-cat-violet",
  orange: "bg-cat-orange-soft text-cat-orange",
  pink: "bg-cat-pink-soft text-cat-pink",
  green: "bg-cat-green-soft text-cat-green",
};

/** Solid fill, for small markers such as row stripes and dots. */
export const solidColorClasses: Record<CategoryColor, string> = {
  blue: "bg-cat-blue",
  violet: "bg-cat-violet",
  orange: "bg-cat-orange",
  pink: "bg-cat-pink",
  green: "bg-cat-green",
};

/** A stable colour for a person, so their avatar looks the same everywhere. */
export function colorForId(id: string): CategoryColor {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length];
}
