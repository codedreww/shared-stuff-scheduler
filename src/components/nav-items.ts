import { Boxes, CalendarDays, ClipboardList, LayoutDashboard, type LucideIcon } from "lucide-react";

import type { Page } from "@/lib/app-context";

export type NavItem = {
  page: Page;
  label: string;
  icon: LucideIcon;
  adminOnly: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { page: "dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { page: "browse", label: "Browse", icon: CalendarDays, adminOnly: false },
  { page: "bookings", label: "My bookings", icon: ClipboardList, adminOnly: false },
  { page: "items", label: "Manage items", icon: Boxes, adminOnly: true },
];

export const PAGE_TITLES: Record<Page, string> = {
  dashboard: "Dashboard",
  browse: "Browse",
  bookings: "My bookings",
  items: "Manage items",
};
