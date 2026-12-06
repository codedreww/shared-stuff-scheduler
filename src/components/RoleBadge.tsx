import { ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Role } from "@/lib/booking";

/** "Admin" in the accent colour, or a quiet "Employee". */
export function RoleBadge(props: { role: Role; className?: string }) {
  if (props.role === "admin") {
    return (
      <Badge className={props.className}>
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
