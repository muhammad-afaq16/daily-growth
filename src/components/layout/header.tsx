"use client";

import { usePathname } from "next/navigation";
import { Bell, Menu, Moon } from "lucide-react";

const pageTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/daily-checklist": "Daily Checklist",
  "/reflection": "Reflection",
  "/history": "History",
  "/analytics": "Analytics",
  "/settings": "Settings",
};

interface HeaderProps {
  onMenuClick: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const pathname = usePathname();
  const title = pageTitles[pathname] ?? "Dashboard";

  return (
    <header className="flex h-16 items-center justify-between border-b px-4 md:px-6">
      <div className="flex items-center gap-3">
        <button className="md:hidden" onClick={onMenuClick}>
          <Menu size={22} />
        </button>

        <h2 className="text-lg font-semibold">{title}</h2>
      </div>

      <div className="flex items-center gap-4">
        <button aria-label="Toggle theme">
          <Moon size={20} />
        </button>

        <button aria-label="Notifications">
          <Bell size={20} />
        </button>

        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-medium">
          A
        </div>
      </div>
    </header>
  );
}
