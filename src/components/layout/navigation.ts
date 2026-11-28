import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  LayoutDashboard,
  ListChecks,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  /** Full name: sidebar, page title. */
  label: string;
  /** Fits the mobile tab bar. */
  shortLabel: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** Single source of truth for navigation (sidebar, tab bar, titles). */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Today",
    items: [
      { href: "/dashboard", label: "Dashboard", shortLabel: "Dashboard", icon: LayoutDashboard },
      { href: "/daily-checklist", label: "Daily Checklist", shortLabel: "Checklist", icon: ListChecks },
      { href: "/reflection", label: "Reflection", shortLabel: "Reflection", icon: BookOpen },
    ],
  },
  {
    label: "Review",
    items: [
      { href: "/history", label: "History", shortLabel: "History", icon: CalendarDays },
      { href: "/analytics", label: "Analytics", shortLabel: "Analytics", icon: ChartNoAxesCombined },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  href: "/settings",
  label: "Settings",
  shortLabel: "Settings",
  icon: Settings,
};

export const CHECKLIST_HREF = "/daily-checklist";

/** Primary destinations shown in the mobile tab bar (Settings lives in the top bar). */
export const MOBILE_TABS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
