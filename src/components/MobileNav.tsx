import type { MouseEvent } from "react";

import { AppLogo } from "@/components/AppLogo";
import { UserMenu } from "@/components/UserMenu";
import { NAV_ITEMS, navLabel } from "@/components/nav-items";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";

/** Phone top bar (below md): app name and the user menu. */
export function MobileTopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b bg-background/85 px-4 backdrop-blur-md md:hidden">
      <AppLogo />
      <UserMenu variant="compact" />
    </header>
  );
}

/** Phone tab bar (below md): one tab per page, at least 44px tall. */
export function MobileNav() {
  const { page, setPage, isAdmin } = useApp();
  const items = NAV_ITEMS.filter((item) => isAdmin || !item.adminOnly);

  return (
    <nav
      aria-label="Main"
      className="shrink-0 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active = page === item.page;
          const Icon = item.icon;
          return (
            <li key={item.page}>
              <a
                href={`#${item.page}`}
                aria-current={active ? "page" : undefined}
                onClick={(event: MouseEvent) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                  event.preventDefault();
                  setPage(item.page);
                }}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[0.7rem] font-medium outline-none transition-colors focus-visible:bg-muted",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active && "bg-muted",
                  )}
                >
                  <Icon className="size-5" strokeWidth={active ? 2.25 : 1.75} />
                </span>
                <span className="max-w-full truncate">{navLabel(item, isAdmin)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
