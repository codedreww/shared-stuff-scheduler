import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { User } from "@/lib/booking";
import { colorForId, softColorClasses } from "@/lib/colors";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A person's initials in a circle tinted with their own colour. */
export function UserAvatar(props: {
  user: User;
  size?: "sm" | "default" | "lg";
  className?: string;
  fallbackClassName?: string;
}) {
  const { user, size = "default", className, fallbackClassName } = props;
  return (
    <Avatar size={size} className={className} aria-hidden="true">
      <AvatarFallback
        className={cn("font-semibold tracking-wide", softColorClasses[colorForId(user.id)], fallbackClassName)}
      >
        {initials(user.name)}
      </AvatarFallback>
    </Avatar>
  );
}
