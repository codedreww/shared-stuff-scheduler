import type { MouseEvent } from "react";

import { AppLogo } from "@/components/AppLogo";
import { UserMenu } from "@/components/UserMenu";
import { NAV_ITEMS, navLabel, type NavItem } from "@/components/nav-items";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";

/** The fixed left column at md and up: logo, navigation, user menu. */
export function Sidebar() {
  const { isAdmin } = useApp();
  const main = NAV_ITEMS.filter((item) => !item.adminOnly);
  const admin = NAV_ITEMS.filter((item) => item.adminOnly);

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-16 items-center px-5">
        <AppLogo />
      </div>

      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-3">
        <ul className="space-y-0.5">
          {main.map((item) => (
            <li key={item.page}>
              <SidebarLink item={item} />
            </li>
          ))}
        </ul>

        {isAdmin && (
          <div>
            <p
              id="nav-admin"
              className="px-2.5 pb-1.5 text-xs font-medium text-muted-foreground"
            >
              Admin
            </p>
            <ul aria-labelledby="nav-admin" className="space-y-0.5">
              {admin.map((item) => (
                <li key={item.page}>
                  <SidebarLink item={item} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <UserMenu variant="sidebar" />
      </div>
    </aside>
  );
}

function SidebarLink({ item }: { item: NavItem }) {
  const { page, setPage, isAdmin } = useApp();
  const active = page === item.page;
  const Icon = item.icon;

  return (
    <a
      href={`#${item.page}`}
      aria-current={active ? "page" : undefined}
      onClick={(event: MouseEvent) => {
        // Let modified clicks open a new tab as usual.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        setPage(item.page);
      }}
      className={cn(
        "group relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "bg-muted text-foreground"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      <Icon
        className={cn(
          "size-4.5 shrink-0",
          active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
        )}
      />
      {navLabel(item, isAdmin)}
    </a>
  );
}
