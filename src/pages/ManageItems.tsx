import { useState } from "react";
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

import { CategoryIcon } from "@/components/CategoryIcon";
import { EmptyState } from "@/components/EmptyState";
import { ItemDialog, type ItemDialogTarget } from "@/components/ItemDialog";
import { PageHeader } from "@/components/PageHeader";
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
import { Badge } from "@/components/ui/badge";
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
import type { Item } from "@/lib/booking";
import { groupItems, outOfServiceImpact } from "@/lib/catalogue";
import { deleteItem, updateItem } from "@/lib/store";
import { liveBookingCount } from "@/lib/summary";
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

  const groups = groupItems(state.categories, state.items, query);
  const offline = state.items.filter((i) => i.status === "out_of_service").length;
  const live = (item: Item) => liveBookingCount(item.id, state.bookings, now);

  const actions: RowActions = {
    edit: (item) => setDialog({ itemId: item.id }),
    toggleService: (item) => {
      if (item.status === "active") setConfirm({ kind: "out-of-service", item });
      else apply(updateItem(item.id, { status: "active" }, currentUser.id), "Back in service");
    },
    remove: (item) => setConfirm({ kind: "delete", item }),
  };

  function confirmAction() {
    if (!confirm) return;
    if (confirm.kind === "out-of-service") {
      apply(
        updateItem(confirm.item.id, { status: "out_of_service" }, currentUser.id),
        "Marked out of service",
      );
    } else {
      apply(deleteItem(confirm.item.id, currentUser.id), "Item removed");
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
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id={`category-${category.id}`} className="flex items-center gap-2 text-sm font-semibold">
                  <CategoryIcon category={category} className="size-7 rounded-md" />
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
                <p className="rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground">
                  No items in {category.name} yet.
                </p>
              ) : (
                <>
                  <ItemTable items={items} live={live} actions={actions} />
                  <ul className="grid gap-3 sm:grid-cols-2 md:hidden">
                    {items.map((item) => (
                      <ItemCardRow key={item.id} item={item} live={live(item)} actions={actions} />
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
        <AlertDialogContent>
          {confirm && (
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
                    : `Nobody can book it until you return it to service. ${outOfServiceImpact(live(confirm.item))}`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{confirm.kind === "delete" ? "Keep item" : "Keep in service"}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={confirmAction}>
                  {confirm.kind === "delete" ? "Delete item" : "Mark out of service"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type RowActions = {
  edit(item: Item): void;
  toggleService(item: Item): void;
  remove(item: Item): void;
};

/** md and up: one table per category. */
function ItemTable(props: { items: Item[]; live(item: Item): number; actions: RowActions }) {
  return (
    <div className="hidden overflow-hidden rounded-xl border bg-card shadow-xs md:block">
      <table className="w-full table-fixed text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="w-20 px-4 py-2.5 font-medium">Code</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Name</th>
            <th scope="col" className="w-1/4 px-4 py-2.5 font-medium">Location</th>
            <th scope="col" className="w-36 px-4 py-2.5 font-medium">Status</th>
            <th scope="col" className="w-24 px-4 py-2.5 text-right font-medium">Upcoming</th>
            <th scope="col" className="w-32 px-4 py-2.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {props.items.map((item) => {
            const live = props.live(item);
            return (
              <tr key={item.id} className={cn(item.status !== "active" && "bg-muted/30")}>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{item.code}</td>
                <td className="px-4 py-3">
                  <p className="truncate font-medium">{item.name}</p>
                  {item.description && (
                    <p className="truncate text-xs text-muted-foreground" title={item.description}>
                      {item.description}
                    </p>
                  )}
                </td>
                <td className="truncate px-4 py-3 text-muted-foreground" title={item.location}>
                  {item.location || "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge item={item} />
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {live > 0 ? live : <span className="text-muted-foreground">None</span>}
                </td>
                <td className="px-4 py-2">
                  <RowButtons item={item} actions={props.actions} />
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
function ItemCardRow(props: { item: Item; live: number; actions: RowActions }) {
  const { item, live } = props;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs",
        item.status !== "active" && "bg-muted/30",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-medium leading-snug">{item.name}</h3>
          {item.location && (
            <p className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.location}</span>
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
          {item.code}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col items-start gap-1 text-sm">
          <StatusBadge item={item} />
          <span className="text-muted-foreground">
            {live === 0 ? "No upcoming bookings" : live === 1 ? "1 upcoming booking" : `${live} upcoming bookings`}
          </span>
        </div>
        <RowButtons item={item} actions={props.actions} />
      </div>
    </li>
  );
}

function StatusBadge(props: { item: Item }) {
  if (props.item.status === "active") {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
        Active
      </Badge>
    );
  }
  return (
    <Badge className="bg-cat-orange-soft text-cat-orange">
      <Wrench data-icon="inline-start" aria-hidden="true" />
      Out of service
    </Badge>
  );
}

/** Edit, plus a menu with the status toggle and Delete. */
function RowButtons(props: { item: Item; actions: RowActions }) {
  const { item, actions } = props;
  const active = item.status === "active";
  return (
    <div className="flex items-center justify-end gap-1.5">
      <Button
        variant="outline"
        size="sm"
        aria-label={`Edit ${item.name}`}
        onClick={() => actions.edit(item)}
      >
        <Pencil data-icon="inline-start" aria-hidden="true" />
        Edit
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" aria-label={`More actions for ${item.name}`} />}
        >
          <MoreHorizontal aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => actions.toggleService(item)}>
            {active ? <Wrench aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
            {active ? "Mark out of service" : "Return to service"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => actions.remove(item)}>
            <Trash2 aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
