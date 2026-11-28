"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { SETTINGS_ITEM, isActivePath } from "./navigation";
import { ThemeToggle } from "./theme-toggle";

/** Phones only: brand + theme + settings. Page titles live in each page. */
export function MobileHeader({ className }: { className?: string }) {
  const pathname = usePathname();
  const settingsActive = isActivePath(pathname, SETTINGS_ITEM.href);
  const SettingsIcon = SETTINGS_ITEM.icon;

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md",
        className
      )}
    >
      <div className="flex h-header items-center justify-between gap-3 pr-2 pl-4">
        <Brand />
        <div className="flex items-center">
          <ThemeToggle />
          <Tooltip content="Settings">
            <Link
              href={SETTINGS_ITEM.href}
              aria-label="Settings"
              aria-current={settingsActive ? "page" : undefined}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                settingsActive && "bg-accent text-accent-foreground hover:bg-accent"
              )}
            >
              <SettingsIcon />
            </Link>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}
