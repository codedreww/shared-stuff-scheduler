import { useEffect } from "react";
import { ArrowRight, Info } from "lucide-react";

import { LogoMark } from "@/components/AppLogo";
import { RoleBadge } from "@/components/RoleBadge";
import { UserAvatar } from "@/components/UserAvatar";
import type { User } from "@/lib/booking";

/** The person picker shown when nobody is signed in. */
export function SignIn(props: { users: User[]; onSignIn(userId: string): void }) {
  // Admins first, then everyone else in their seeded order.
  const users = [...props.users].sort(
    (a, b) => Number(b.role === "admin") - Number(a.role === "admin"),
  );

  useEffect(() => {
    document.title = "Sign in · Shared Stuff Scheduler";
  }, []);

  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4 py-12">
      {/* Soft teal glow behind the picker. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_top,var(--color-primary)_0%,transparent_65%)] opacity-[0.12] dark:opacity-[0.18]"
      />

      <main className="w-full max-w-4xl">
        <div className="mb-10 flex flex-col items-center text-center">
          <LogoMark className="mb-5 size-12 rounded-xl" />
          <p className="text-sm font-medium text-primary">Shared Stuff Scheduler</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            Who's using the scheduler?
          </h1>
          <p className="mt-3 max-w-md text-pretty text-muted-foreground">
            Choose your name to book vehicles, projectors and StarLink units.
          </p>
        </div>

        <ul aria-label="People" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
          {users.map((user) => (
            <li key={user.id}>
              <button
                type="button"
                onClick={() => props.onSignIn(user.id)}
                className="group relative flex w-full items-center gap-4 rounded-2xl border bg-card p-4 text-left shadow-xs outline-none transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-0 sm:w-40 sm:flex-col sm:gap-3 sm:px-4 sm:py-6 sm:text-center"
              >
                <UserAvatar
                  user={user}
                  className="size-11 sm:size-14"
                  fallbackClassName="text-base sm:text-lg"
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:items-center">
                  <span className="truncate font-medium">{user.name}</span>
                  <RoleBadge role={user.role} />
                </span>
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary sm:hidden"
                />
              </button>
            </li>
          ))}
        </ul>

        <p className="mx-auto mt-10 max-w-md text-center text-sm text-pretty text-muted-foreground">
          <Info aria-hidden="true" className="mr-1.5 -mt-0.5 inline size-4" />
          This is a demo sign-in without passwords. Anyone can pick any name.
        </p>
      </main>
    </div>
  );
}
