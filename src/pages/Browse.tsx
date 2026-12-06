import { CalendarRange, MapPin } from "lucide-react";

import { CategoryIcon } from "@/components/CategoryIcon";
import { PageHeader } from "@/components/PageHeader";
import { Placeholder } from "@/components/Placeholder";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/lib/app-context";
import { MAX_DAYS } from "@/lib/booking";

/** Placeholder: Task 4 replaces the body with the week timeline. */
export function Browse() {
  const { state } = useApp();

  return (
    <>
      <PageHeader
        title="Browse"
        description={`Find a free item and book it for up to ${MAX_DAYS} days.`}
      />

      <Placeholder icon={CalendarRange} title="Week timeline">
        Each item gets a row across the week, so you can see when it's free and drag to
        book.
      </Placeholder>

      <div className="mt-10 space-y-8">
        {state.categories.map((category) => {
          const items = state.items.filter((i) => i.categoryId === category.id);
          if (items.length === 0) return null;
          return (
            <section key={category.id} aria-labelledby={`cat-${category.id}`}>
              <div className="mb-3 flex items-center gap-2.5">
                <CategoryIcon category={category} className="size-7 rounded-md" />
                <h2 id={`cat-${category.id}`} className="text-sm font-semibold">
                  {category.name}
                </h2>
                <span className="text-sm text-muted-foreground">{items.length}</span>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <li key={item.id} className="rounded-xl border bg-card p-4 shadow-xs">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium">{item.name}</p>
                      <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                        {item.code}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {item.location}
                    </p>
                    {item.status === "out_of_service" && (
                      <Badge variant="destructive" className="mt-3">
                        Out of service
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
