import { ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Role } from "@/lib/booking";
import { cn } from "@/lib/utils";

/** "Admin" with a shield, or a quieter "Employee". Both neutral. */
export function RoleBadge(props: { role: Role; className?: string }) {
  if (props.role === "admin") {
    return (
      <Badge variant="secondary" className={props.className}>
        <ShieldCheck data-icon="inline-start" />
        Admin
      </Badge>
    );
  }
  return (
    <Badge variant="ghost" className={cn("px-0 text-muted-foreground", props.className)}>
      Employee
    </Badge>
  );
}
