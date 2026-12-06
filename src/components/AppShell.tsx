import { useEffect, useRef } from "react";

import { ItemDetailDialog } from "@/components/ItemDetailDialog";
import { MobileNav, MobileTopBar } from "@/components/MobileNav";
import { pageTitle } from "@/components/nav-items";
import { Sidebar } from "@/components/Sidebar";
import { useApp, type Page } from "@/lib/app-context";
import { Browse } from "@/pages/Browse";
import { Dashboard } from "@/pages/Dashboard";
import { ManageItems } from "@/pages/ManageItems";
import { MyBookings } from "@/pages/MyBookings";

const PAGES: Record<Page, () => React.JSX.Element> = {
  dashboard: Dashboard,
  browse: Browse,
  bookings: MyBookings,
  items: ManageItems,
};

/**
 * The frame every page lives in: sidebar at md and up, top bar and tab bar
 * below. Only the main area scrolls.
 */
export function AppShell() {
  const { page, isAdmin } = useApp();
  const mainRef = useRef<HTMLElement>(null);
  const CurrentPage = PAGES[page];

  // A new page starts at the top, and the tab title says where you are.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
    document.title = `${pageTitle(page, isAdmin)} · Shared Stuff Scheduler`;
  }, [page, isAdmin]);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        <main ref={mainRef} className="relative min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 md:px-10 md:py-10">
            <CurrentPage />
          </div>
        </main>
        <MobileNav />
      </div>
      <ItemDetailDialog />
    </div>
  );
}
