// What every page needs: the data, who is signed in, and which page is open.
// App.tsx builds the value with useAppValue and provides it; pages read it
// with useApp.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import type { User } from "@/lib/booking";
import { resetState } from "@/lib/store";
import type { AppState, StoreResult } from "@/lib/store";

export type Page = "dashboard" | "browse" | "bookings" | "items";

/** The item whose details panel is open, and where the panel should start. */
export type ItemDetail = { itemId: string; section: "top" | "availability" };

export type AppContextValue = {
  state: AppState;
  currentUser: User;
  isAdmin: boolean;
  /** False for admins: they can cancel anyone's booking, so they hold none of their own. */
  canBook: boolean;
  page: Page;
  setPage(page: Page): void;
  /** Category Browse should open filtered to; null for all. Set by openBrowse. */
  browseCategoryId: string | null;
  /** Goes to Browse, filtered to one category when given. */
  openBrowse(categoryId?: string): void;
  /** The open item details panel, or null. */
  itemDetail: ItemDetail | null;
  /** Opens the details panel for an item, from any page. "availability" starts at its next 7 days. */
  openItem(itemId: string, section?: ItemDetail["section"]): void;
  closeItem(): void;
  apply<T>(result: StoreResult<T>, successMessage?: string): boolean; // sets state, toasts, returns ok
  signOut(): void;
  resetDemo(): void;
};

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppContext.Provider");
  return value;
}

const PAGES: Page[] = ["dashboard", "browse", "bookings", "items"];

/** The page named in the address bar, or the dashboard if it names none we allow. */
function pageFromHash(isAdmin: boolean): Page {
  const name = window.location.hash.slice(1);
  const page = PAGES.find((p) => p === name);
  if (!page || (page === "items" && !isAdmin)) return "dashboard";
  return page;
}

/** Builds the context value. Only App.tsx calls this. */
export function useAppValue(options: {
  state: AppState;
  setState(state: AppState): void;
  currentUser: User;
  signOut(): void;
}): AppContextValue {
  const { state, setState, currentUser, signOut } = options;
  const isAdmin = currentUser.role === "admin";

  const [requested, setRequested] = useState<Page>(() => pageFromHash(isAdmin));
  const [browseCategoryId, setBrowseCategoryId] = useState<string | null>(null);
  const [itemDetail, setItemDetail] = useState<ItemDetail | null>(null);
  // Someone who stops being an admin (another tab, a reset) leaves Manage items.
  const page: Page = requested === "items" && !isAdmin ? "dashboard" : requested;

  // Keep the address bar in step without adding a history entry, e.g. on
  // first load ("" → "#dashboard") or after a redirect.
  useEffect(() => {
    if (window.location.hash !== `#${page}`) {
      history.replaceState(null, "", `#${page}`);
    }
  }, [page]);

  // Back and forward buttons change the hash.
  useEffect(() => {
    const onHashChange = () => setRequested(pageFromHash(isAdmin));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [isAdmin]);

  const setPage = useCallback(
    (next: Page) => {
      const allowed = next === "items" && !isAdmin ? "dashboard" : next;
      // Assigning the hash adds a history entry, so Back returns here.
      if (window.location.hash !== `#${allowed}`) window.location.hash = allowed;
      setRequested(allowed);
      // Ordinary navigation shows every category.
      setBrowseCategoryId(null);
    },
    [isAdmin],
  );

  const openBrowse = useCallback(
    (categoryId?: string) => {
      setPage("browse");
      setBrowseCategoryId(categoryId ?? null);
    },
    [setPage],
  );

  const openItem = useCallback((itemId: string, section: ItemDetail["section"] = "top") => {
    setItemDetail({ itemId, section });
  }, []);
  const closeItem = useCallback(() => setItemDetail(null), []);

  const apply = useCallback(
    <T,>(result: StoreResult<T>, successMessage?: string): boolean => {
      setState(result.state);
      if (!result.ok) {
        toast.error(result.reason);
        return false;
      }
      if (successMessage) toast.success(successMessage);
      return true;
    },
    [setState],
  );

  const resetDemo = useCallback(() => {
    setState(resetState());
    toast.success("Demo data reset");
  }, [setState]);

  return useMemo(
    () => ({
      state,
      currentUser,
      isAdmin,
      canBook: !isAdmin,
      page,
      setPage,
      browseCategoryId,
      openBrowse,
      itemDetail,
      openItem,
      closeItem,
      apply,
      signOut,
      resetDemo,
    }),
    [
      state,
      currentUser,
      isAdmin,
      page,
      setPage,
      browseCategoryId,
      openBrowse,
      itemDetail,
      openItem,
      closeItem,
      apply,
      signOut,
      resetDemo,
    ],
  );
}
