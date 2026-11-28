import { cn } from "@/lib/utils";

/**
 * Shared by sidebar nav links and the theme row so every row looks the same.
 * Below `lg` the sidebar is an icon rail: rows centre their icon.
 */
export function sidebarItemClassName(active: boolean) {
  return cn(
    "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm font-medium transition-colors outline-none",
    "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
    "max-lg:justify-center max-lg:px-0",
    active
      ? "bg-sidebar-accent text-sidebar-accent-foreground"
      : "text-sidebar-foreground hover:bg-muted hover:text-foreground"
  );
}
