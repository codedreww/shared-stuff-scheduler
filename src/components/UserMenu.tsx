import { useState } from "react";
import { ChevronsUpDown, Monitor, Moon, RotateCcw, Sun, UsersRound } from "lucide-react";
import { useTheme } from "next-themes";

import { UserAvatar } from "@/components/UserAvatar";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApp } from "@/lib/app-context";
import { cn } from "@/lib/utils";

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

/**
 * Who is signed in, with theme, Switch user and Reset demo data.
 * "sidebar" is a full-width row for the bottom of the sidebar;
 * "compact" is just the avatar, for the phone top bar.
 */
export function UserMenu(props: { variant: "sidebar" | "compact" }) {
  const { currentUser, signOut, resetDemo } = useApp();
  const { theme = "system", setTheme } = useTheme();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const roleLabel = currentUser.role === "admin" ? "Admin" : "Employee";
  const sidebar = props.variant === "sidebar";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`Account menu for ${currentUser.name}`}
          className={cn(
            "flex items-center rounded-lg text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
            sidebar
              ? "w-full gap-3 p-2 hover:bg-muted data-popup-open:bg-muted"
              : "size-11 justify-center rounded-full hover:bg-muted data-popup-open:bg-muted",
          )}
        >
          <UserAvatar user={currentUser} />
          {sidebar && (
            <>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium">{currentUser.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{roleLabel}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
            </>
          )}
        </DropdownMenuTrigger>

        <DropdownMenuContent
          side={sidebar ? "top" : "bottom"}
          align={sidebar ? "start" : "end"}
          sideOffset={6}
          className={sidebar ? "min-w-56" : "w-60"}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel className="flex items-center gap-2.5 px-2 py-1.5 text-foreground">
              <UserAvatar user={currentUser} size="sm" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-medium">{currentUser.name}</span>
                <span className="block text-xs font-normal text-muted-foreground">
                  Signed in as {roleLabel.toLowerCase()}
                </span>
              </span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuLabel>Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value)}>
              {THEMES.map(({ value, label, icon: Icon }) => (
                <DropdownMenuRadioItem key={value} value={value} className="py-1.5">
                  <Icon className="text-muted-foreground" />
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem className="py-1.5" onClick={signOut}>
              <UsersRound className="text-muted-foreground" />
              Switch user
            </DropdownMenuItem>
            <DropdownMenuItem
              className="py-1.5"
              variant="destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <RotateCcw />
              Reset demo data
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset demo data?</AlertDialogTitle>
            <AlertDialogDescription>
              All items, categories and bookings in this browser go back to the example
              data. Changes you or anyone else made here are lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my data</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                resetDemo();
                setConfirmOpen(false);
              }}
            >
              Reset data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
