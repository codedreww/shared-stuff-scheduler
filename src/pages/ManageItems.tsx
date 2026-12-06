import { Boxes } from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { Placeholder, Stat } from "@/components/Placeholder";
import { useApp } from "@/lib/app-context";

/** Placeholder: Task 6 replaces the body with item management. Admin only. */
export function ManageItems() {
  const { state } = useApp();
  const outOfService = state.items.filter((i) => i.status === "out_of_service").length;

  return (
    <>
      <PageHeader
        title="Manage items"
        description="Add things to loan out, edit their details, and take them out of service."
      />

      <section aria-label="Summary" className="mb-8 grid gap-3 sm:grid-cols-3">
        <Stat label="Items" value={state.items.length} />
        <Stat label="Categories" value={state.categories.length} />
        <Stat label="Out of service" value={outOfService} />
      </section>

      <Placeholder icon={Boxes} title="Item catalogue">
        Items will be listed here by category, with their code, location and status.
      </Placeholder>
    </>
  );
}
