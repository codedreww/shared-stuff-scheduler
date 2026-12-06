import { ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Role } from "@/lib/booking";
import { cn } from "@/lib/utils";

/** "Admin" in the periwinkle accent, or a quiet "Employee". */
export function RoleBadge(props: { role: Role; className?: string }) {
  if (props.role === "admin") {
    return (
      <Badge className={cn("bg-brand-soft text-brand", props.className)}>
        <ShieldCheck data-icon="inline-start" />
        Admin
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className={props.className}>
      Employee
    </Badge>
  );
}
