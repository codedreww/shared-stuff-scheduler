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

/** The category hue as a foreground only, for an icon on a neutral tile. */
export const textColorClasses: Record<CategoryColor, string> = {
  blue: "text-cat-blue",
  violet: "text-cat-violet",
  orange: "text-cat-orange",
  pink: "text-cat-pink",
  green: "text-cat-green",
};

/** Solid fill, for small markers such as dots and colour swatches. */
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

/**
 * Meaningful states, each with its own hue used everywhere: dots, badges,
 * stat tiles, meters and the timeline.
 * free = green, out = amber, upcoming = periwinkle, returned = grey,
 * off (out of service) = red, due (due back soon) = orange.
 */
export type StatusTone = "free" | "out" | "upcoming" | "returned" | "off" | "due";

/** Solid fill, for dots, bars and meters. */
export const statusDotClasses: Record<StatusTone, string> = {
  free: "bg-status-free",
  out: "bg-status-out",
  upcoming: "bg-status-upcoming",
  returned: "bg-status-returned",
  off: "bg-status-off",
  due: "bg-status-due",
};

/** Text in the status hue, readable on cards and on the soft tint. */
export const statusTextClasses: Record<StatusTone, string> = {
  free: "text-status-free-text",
  out: "text-status-out-text",
  upcoming: "text-status-upcoming-text",
  returned: "text-status-returned-text",
  off: "text-status-off-text",
  due: "text-status-due-text",
};

/** Tinted tile with text in the status hue, for icon tiles. */
export const statusSoftClasses: Record<StatusTone, string> = {
  free: "bg-status-free-soft text-status-free-text",
  out: "bg-status-out-soft text-status-out-text",
  upcoming: "bg-status-upcoming-soft text-status-upcoming-text",
  returned: "bg-status-returned-soft text-status-returned-text",
  off: "bg-status-off-soft text-status-off-text",
  due: "bg-status-due-soft text-status-due-text",
};

/** The hue of each booking phase. */
export const PHASE_TONES = { active: "out", upcoming: "upcoming", past: "returned" } as const satisfies Record<
  "active" | "upcoming" | "past",
  StatusTone
>;
