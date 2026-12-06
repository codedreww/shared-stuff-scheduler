// Helpers for managing the item catalogue.
// Pure: no React, no storage, no clock.

import type { Category, CategoryIcon as CategoryIconName, Item } from "@/lib/booking";

const CODE = /^([A-Za-z]+)-?(\d+)$/;

/** The letters before the number in a code: "V-04" → "V". Null for other shapes. */
function codePrefix(code: string): string | null {
  const match = CODE.exec(code.trim());
  return match ? match[1].toUpperCase() : null;
}

/**
 * The code a new item in this category would most naturally get: the
 * letters its items already use (or the first letter of the category's
 * name), then one more than the highest number with those letters, e.g.
 * "V-04" after "V-03". Never a code that is already taken.
 */
export function suggestCode(categoryName: string, categoryId: string | null, items: Item[]): string {
  const inCategory = categoryId ? items.filter((i) => i.categoryId === categoryId) : [];
  const usedPrefix = inCategory.map((i) => codePrefix(i.code)).find((p) => p !== null);
  const letter = categoryName.trim().match(/[A-Za-z]/)?.[0]?.toUpperCase() ?? "X";
  const prefix = usedPrefix ?? letter;

  let highest = 0;
  let width = 2;
  for (const item of items) {
    const match = CODE.exec(item.code.trim());
    if (!match || match[1].toUpperCase() !== prefix) continue;
    highest = Math.max(highest, Number(match[2]));
    width = Math.max(width, match[2].length);
  }

  const taken = new Set(items.map((i) => i.code.trim().toLowerCase()));
  let next = highest + 1;
  let code = `${prefix}-${String(next).padStart(width, "0")}`;
  while (taken.has(code.toLowerCase())) {
    next += 1;
    code = `${prefix}-${String(next).padStart(width, "0")}`;
  }
  return code;
}

type ItemGroup = { category: Category; items: Item[] };

/**
 * Items grouped by category in catalogue order, sorted by code, keeping only
 * those whose name, code, location or category matches the search. With no
 * search, empty categories are kept so items can be added to them.
 */
export function groupItems(categories: Category[], items: Item[], query: string): ItemGroup[] {
  const words = query.trim().toLowerCase();
  return categories
    .map((category) => ({
      category,
      items: items
        .filter((item) => {
          if (item.categoryId !== category.id) return false;
          if (!words) return true;
          return [item.name, item.code, item.location, category.name]
            .join(" ")
            .toLowerCase()
            .includes(words);
        })
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
    }))
    .filter((group) => !words || group.items.length > 0);
}

/**
 * What happens to an item's bookings when it goes out of service, given how
 * many are out now (active) and how many are still to start (upcoming).
 */
export function outOfServiceImpact(counts: { active: number; upcoming: number }): string {
  const { active, upcoming } = counts;
  if (active + upcoming === 0) return "Nobody has it booked.";
  const parts: string[] = [];
  if (active > 0) parts.push(active === 1 ? "The booking that's out now" : `${active} bookings that are out now`);
  if (upcoming > 0) {
    const text = upcoming === 1 ? "1 upcoming booking" : `${upcoming} upcoming bookings`;
    parts.push(parts.length ? text : text[0].toUpperCase() + text.slice(1));
  }
  const verb = active + upcoming === 1 ? "stays" : "stay";
  return `${parts.join(" and ")} ${verb} in place and will be flagged.`;
}

/** Every icon a category can use, in the order the picker shows them. */
export const CATEGORY_ICONS: CategoryIconName[] = [
  "car",
  "projector",
  "satellite",
  "laptop",
  "camera",
  "wrench",
  "box",
];

export type ItemField = "name" | "code" | "category" | "photo";

/** Which form field a refusal from addItem or updateItem is about, if any. */
export function fieldForItemError(reason: string): ItemField | null {
  if (reason === "Enter a name.") return "name";
  if (reason === "Enter a code." || reason === "That code is already used by another item.") {
    return "code";
  }
  if (reason === "Choose a category.") return "category";
  if (reason.startsWith("That photo ")) return "photo";
  return null;
}

/** True when a refusal from addCategory is about the new category's name. */
export function isCategoryNameError(reason: string): boolean {
  return reason === "Enter a name." || reason.endsWith("is already a category.");
}
