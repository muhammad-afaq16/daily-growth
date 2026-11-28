"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTodayProgress } from "@/hooks/use-today-progress";
import { cn } from "@/lib/utils";
import { CHECKLIST_HREF, MOBILE_TABS, isActivePath } from "./navigation";

/**
 * The bar is h-16 (4rem) + safe-area inset; AppShell pads <main> to match.
 *
 * Phones only: thumb-reachable primary navigation. The checklist is always
 * one tap away; a small dot marks it while today's questions remain.
 */
export function MobileTabBar({ className }: { className?: string }) {
  const pathname = usePathname();
  const progress = useTodayProgress();
  const remaining = progress?.unanswered ?? 0;

  return (
    <nav
      aria-label="Main"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md",
        className
      )}
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {MOBILE_TABS.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          const showDot = item.href === CHECKLIST_HREF && remaining > 0;
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] leading-none font-medium transition-colors outline-none",
                  "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring",
                  active ? "text-foreground" : "text-muted-foreground"
                )}
              >
                <span
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active
                      ? "bg-accent text-accent-foreground"
                      : "group-hover:bg-muted"
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  {showDot && (
                    <span className="absolute top-0.5 right-2.5 size-2 rounded-full bg-primary ring-2 ring-background" />
                  )}
                </span>
                <span>{item.shortLabel}</span>
                {showDot && <span className="sr-only">, {remaining} left today</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
