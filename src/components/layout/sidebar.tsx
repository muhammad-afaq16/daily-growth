"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check } from "lucide-react";
import { useTodayProgress } from "@/hooks/use-today-progress";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { CHECKLIST_HREF, NAV_GROUPS, SETTINGS_ITEM, isActivePath, type NavItem } from "./navigation";
import { sidebarItemClassName } from "./sidebar-item";
import { ThemeToggle } from "./theme-toggle";

/**
 * Tablet (md): icon rail with tooltips. Desktop (lg): full sidebar.
 * Hidden on phones, which use the bottom tab bar instead.
 */
export function Sidebar({ className }: { className?: string }) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "sticky top-0 h-dvh w-16 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:w-sidebar",
        className
      )}
    >
      <div className="flex h-header shrink-0 items-center px-3.5 lg:px-4">
        <Brand nameClassName="max-lg:sr-only" />
      </div>

      <nav aria-label="Main" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <p className="px-2.5 pb-1 type-overline text-muted-foreground max-lg:sr-only">
              {group.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <li key={item.href}>
                  <SidebarLink item={item} active={isActivePath(pathname, item.href)} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex shrink-0 flex-col gap-0.5 border-t border-sidebar-border px-3 py-3">
        <SidebarLink item={SETTINGS_ITEM} active={isActivePath(pathname, SETTINGS_ITEM.href)} />
        <ThemeToggle variant="sidebar" />
      </div>
    </aside>
  );
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Tooltip content={item.label} side="right" className="lg:hidden">
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={sidebarItemClassName(active)}
      >
        <Icon className="size-4.5 shrink-0" aria-hidden />
        <span className="flex-1 truncate max-lg:sr-only">{item.label}</span>
        {item.href === CHECKLIST_HREF && <ChecklistBadge />}
      </Link>
    </Tooltip>
  );
}

/** "12/28" while in progress, a check when complete. Desktop only. */
function ChecklistBadge() {
  const progress = useTodayProgress();
  if (!progress || !progress.expected) return null;

  if (progress.isComplete) {
    return (
      <span className="flex items-center text-success max-lg:hidden">
        <Check className="size-4" aria-hidden />
        <span className="sr-only">, completed today</span>
      </span>
    );
  }
  return (
    <span className="type-caption text-muted-foreground tabular-nums max-lg:hidden">
      <span className="sr-only">, </span>
      {progress.answered}/{progress.expected}
      <span className="sr-only"> answered today</span>
    </span>
  );
}
