import { useRef, useState } from "react";
import {
  Boxes,
  CircleCheck,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SearchX,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

import { EmptyState } from "@/components/EmptyState";
import { ItemDialog, type ItemDialogTarget } from "@/components/ItemDialog";
import { ItemLink, ItemName, ItemThumb } from "@/components/ItemLink";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusDot";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useApp } from "@/lib/app-context";
import { bookingPhase } from "@/lib/booking";
import type { Category, Item } from "@/lib/booking";
import { groupItems, outOfServiceImpact } from "@/lib/catalogue";
import { deleteItem, updateItem } from "@/lib/store";
import { itemNow, liveBookingCount } from "@/lib/summary";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

type Confirm = { kind: "out-of-service" | "delete"; item: Item };

/** The admin's catalogue: add, edit, take out of service, delete. */
export function ManageItems() {
  const { state, currentUser, apply } = useApp();
  const now = useNow();
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<ItemDialogTarget | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  // The row's menu button, so focus goes back there when a confirmation
  // closes; after a delete the row is gone, so the search box takes it.
  const returnFocus = useRef<HTMLElement | null>(null);
  const deleted = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const groups = groupItems(state.categories, state.items, query);
  const offline = state.items.filter((i) => i.status === "out_of_service").length;
  /** Bookings on an item that are out now, and those still to start. */
  const counts = (item: Item) => {
    let active = 0;
    let upcoming = 0;
    for (const b of state.bookings) {
      if (b.itemId !== item.id) continue;
      const phase = bookingPhase(b, now);
      if (phase === "active") active += 1;
      else if (phase === "upcoming") upcoming += 1;
    }
    return { active, upcoming };
  };
  const live = (item: Item) => liveBookingCount(item.id, state.bookings, now);
  /** True while the item is out with someone. */
  const out = (item: Item) => itemNow(item, state.bookings, now).kind === "out";

  const actions: RowActions = {
    edit: (item) => setDialog({ itemId: item.id }),
    toggleService: (item, opener) => {
      returnFocus.current = opener;
      if (item.status === "active") setConfirm({ kind: "out-of-service", item });
      else apply(updateItem(item.id, { status: "active" }, currentUser.id), `${item.name} is back in service`);
    },
    remove: (item, opener) => {
      returnFocus.current = opener;
      deleted.current = false;
      setConfirm({ kind: "delete", item });
    },
  };

  // Deleting is refused while bookings remain, so say so before offering it.
  const blocked = confirm?.kind === "delete" ? live(confirm.item) : 0;

  function confirmAction() {
    if (!confirm) return;
    if (confirm.kind === "out-of-service") {
      apply(
        updateItem(confirm.item.id, { status: "out_of_service" }, currentUser.id),
        `${confirm.item.name} marked out of service`,
      );
    } else {
      deleted.current = apply(deleteItem(confirm.item.id, currentUser.id), `${confirm.item.name} deleted`);
    }
    setConfirm(null);
  }

  const summary = [
    `${state.items.length} ${state.items.length === 1 ? "item" : "items"}`,
    `${state.categories.length} ${state.categories.length === 1 ? "category" : "categories"}`,
    offline > 0 ? `${offline} out of service` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PageHeader
        title="Manage items"
        description="Add things to loan out, keep their details up to date, and take them out of service when they need repair."
        actions={
          <Button size="lg" onClick={() => setDialog({})}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Add item
          </Button>
        }
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, code or place"
            aria-label="Search items"
            className="h-9 pl-8"
          />
        </div>
        <p className="text-sm text-muted-foreground">{summary}</p>
      </div>

      {groups.length === 0 ? (
        query.trim() ? (
          <EmptyState
            icon={SearchX}
            title="No items match"
            action={
              <Button variant="outline" onClick={() => setQuery("")}>
                <X data-icon="inline-start" aria-hidden="true" />
                Clear search
              </Button>
            }
          >
            Try another name, code or place.
          </EmptyState>
        ) : (
          <EmptyState
            icon={Boxes}
            title="Nothing to loan out yet"
            action={
              <Button onClick={() => setDialog({})}>
                <Plus data-icon="inline-start" aria-hidden="true" />
                Add item
              </Button>
            }
          >
            Add the first item and create its category as you go.
          </EmptyState>
        )
      ) : (
        <div className="space-y-8">
          {groups.map(({ category, items }) => (
            <section key={category.id} aria-labelledby={`category-${category.id}`}>
              <div className="mb-1 flex items-center justify-between gap-3">
                <h2 id={`category-${category.id}`} className="flex items-center gap-2 text-sm font-medium">
                  {category.name}
                  <span className="font-normal text-muted-foreground">{items.length}</span>
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Add an item to ${category.name}`}
                  onClick={() => setDialog({ categoryId: category.id })}
                >
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Add
                </Button>
              </div>

              {items.length === 0 ? (
                <p className="border-y py-4 text-sm text-muted-foreground">
                  No items in {category.name} yet.
                </p>
              ) : (
                <>
                  <ItemTable items={items} category={category} live={live} out={out} actions={actions} />
                  <ul className="divide-y border-y md:hidden">
                    {items.map((item) => (
                      <ItemCardRow key={item.id} item={item} category={category} live={live(item)} out={out(item)} actions={actions} />
                    ))}
                  </ul>
                </>
              )}
            </section>
          ))}
        </div>
      )}

      <ItemDialog target={dialog} onClose={() => setDialog(null)} />

      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
      >
        <AlertDialogContent
          finalFocus={() => (deleted.current ? searchRef.current : returnFocus.current) ?? true}
        >
          {confirm && confirm.kind === "delete" && blocked > 0 ? (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirm.item.name} can't be deleted yet</AlertDialogTitle>
                <AlertDialogDescription>
                  {blocked === 1
                    ? "It still has a booking that is out now or coming up."
                    : `It still has ${blocked} bookings that are out now or coming up.`}{" "}
                  Cancel them under All bookings first, or keep it out of service so nobody
                  can book it.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Close</AlertDialogCancel>
              </AlertDialogFooter>
            </>
          ) : (
            confirm && (
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {confirm.kind === "delete"
                      ? `Delete ${confirm.item.name}?`
                      : `Mark ${confirm.item.name} out of service?`}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {confirm.kind === "delete"
                      ? "It is removed from the catalogue along with its past bookings. This can't be undone."
                      : `Nobody can book it until you return it to service. ${outOfServiceImpact(counts(confirm.item))}`}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{confirm.kind === "delete" ? "Keep item" : "Keep in service"}</AlertDialogCancel>
                  <AlertDialogAction variant="destructive" onClick={confirmAction}>
                    {confirm.kind === "delete" ? "Delete item" : "Mark out of service"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </>
            )
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type RowActions = {
  edit(item: Item): void;
  /** `opener` gets focus back when a confirmation closes. */
  toggleService(item: Item, opener: HTMLElement | null): void;
  remove(item: Item, opener: HTMLElement | null): void;
};

/** md and up: one table per category. */
function ItemTable(props: {
  items: Item[];
  category: Category;
  live(item: Item): number;
  out(item: Item): boolean;
  actions: RowActions;
}) {
  return (
    <div className="hidden border-y md:block">
      <table className="w-full table-fixed text-sm">
        <thead className="border-b text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-20 py-2 pr-4 font-normal">Code</th>
            <th scope="col" className="px-4 py-2 font-normal">Name</th>
            <th scope="col" className="w-1/4 px-4 py-2 font-normal">Location</th>
            <th scope="col" className="w-36 px-4 py-2 font-normal">Status</th>
            <th scope="col" className="w-24 px-4 py-2 text-right font-normal" title="Bookings out now or coming up">
              Bookings<span className="sr-only"> out now or coming up</span>
            </th>
            <th scope="col" className="w-28 py-2 pl-4">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {props.items.map((item) => {
            const live = props.live(item);
            return (
              <tr key={item.id} className="group/row">
                <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">{item.code}</td>
                <td className="px-4 py-2.5">
                  <ItemLink item={item} className="flex w-full items-center gap-3">
                    <ItemThumb item={item} category={props.category} className="size-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">
                        <ItemName className="font-medium">{item.name}</ItemName>
                      </span>
                      {item.description && (
                        <span className="block truncate text-xs text-muted-foreground" title={item.description}>
                          {item.description}
                        </span>
                      )}
                    </span>
                  </ItemLink>
                </td>
                <td className="truncate px-4 py-3 text-muted-foreground" title={item.location}>
                  {item.location || "—"}
                </td>
                <td className="px-4 py-3">
                  <ServiceBadge item={item} out={props.out(item)} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {live > 0 ? live : <span className="text-muted-foreground">None</span>}
                </td>
                <td className="py-2 pl-4">
                  <RowButtons item={item} out={props.out(item)} actions={props.actions} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Below md: one card per item. */
function ItemCardRow(props: { item: Item; category: Category; live: number; out: boolean; actions: RowActions }) {
  const { item, live } = props;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 py-4",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <ItemLink item={item} className="flex min-w-0 flex-1 items-start gap-3">
          <ItemThumb item={item} category={props.category} className="size-11" />
          <span className="min-w-0 flex-1">
            <ItemName className="font-medium leading-snug">{item.name}</ItemName>
            {item.location && (
              <span className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.location}</span>
              </span>
            )}
          </span>
        </ItemLink>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {item.code}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col items-start gap-1 text-sm">
          <ServiceBadge item={item} out={props.out} />
          <span className="text-muted-foreground">
            {live === 0
              ? "Nothing booked"
              : live === 1
                ? "1 booking out now or coming up"
                : `${live} bookings out now or coming up`}
          </span>
        </div>
        <RowButtons item={item} out={props.out} actions={props.actions} />
      </div>
    </li>
  );
}

/** Out of service, out with someone right now, or in service and free. */
function ServiceBadge(props: { item: Item; out: boolean }) {
  if (props.item.status === "active") {
    return props.out ? (
      <StatusBadge tone="out">Out now</StatusBadge>
    ) : (
      <StatusBadge tone="free">In service</StatusBadge>
    );
  }
  return (
    <StatusBadge tone="off" className="text-status-off-text">
      Out of service
    </StatusBadge>
  );
}

/**
 * Edit, plus a menu with the status toggle and Delete. An item that is out
 * with someone can't go out of service until it is back.
 */
function RowButtons(props: { item: Item; out: boolean; actions: RowActions }) {
  const { item, out, actions } = props;
  const active = item.status === "active";
  const menuRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex items-center justify-end gap-0.5">
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Edit ${item.name}`}
        onClick={() => actions.edit(item)}
      >
        <Pencil data-icon="inline-start" aria-hidden="true" />
        Edit
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button ref={menuRef} variant="ghost" size="icon-sm" aria-label={`More actions for ${item.name}`} />
          }
        >
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem disabled={active && out} onClick={() => actions.toggleService(item, menuRef.current)}>
            {active ? <Wrench aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
            {active ? "Mark out of service" : "Return to service"}
            {active && out && <span className="ml-auto text-xs">Out now</span>}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => actions.remove(item, menuRef.current)}>
            <Trash2 aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
