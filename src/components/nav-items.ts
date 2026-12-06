import { Boxes, CalendarDays, ClipboardList, LayoutDashboard, type LucideIcon } from "lucide-react";

import type { Page } from "@/lib/app-context";

export type NavItem = {
  page: Page;
  label: string;
  /** What an admin sees instead, where the page means something else to them. */
  adminLabel?: string;
  icon: LucideIcon;
  adminOnly: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { page: "dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { page: "browse", label: "Browse", icon: CalendarDays, adminOnly: false },
  { page: "bookings", label: "My bookings", adminLabel: "All bookings", icon: ClipboardList, adminOnly: false },
  { page: "items", label: "Manage items", icon: Boxes, adminOnly: true },
];

export const PAGE_TITLES: Record<Page, string> = {
  dashboard: "Dashboard",
  browse: "Browse",
  bookings: "My bookings",
  items: "Manage items",
};

/** The name of a nav entry for this person. */
export function navLabel(item: NavItem, isAdmin: boolean): string {
  return (isAdmin && item.adminLabel) || item.label;
}

/** The browser tab title of a page for this person. */
export function pageTitle(page: Page, isAdmin: boolean): string {
  const item = NAV_ITEMS.find((i) => i.page === page);
  return item ? navLabel(item, isAdmin) : PAGE_TITLES[page];
}
