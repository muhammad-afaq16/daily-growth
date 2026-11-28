"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { sidebarItemClassName } from "./sidebar-item";

/**
 * Flips between light and dark. ("Follow system" lives in Settings.)
 * `sidebar` renders as a nav-style row whose label collapses on the rail.
 */
export function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "sidebar" }) {
  const { resolved, setPreference } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  const label = `Switch to ${next} theme`;
  const Icon = resolved === "dark" ? Sun : Moon;

  if (variant === "sidebar") {
    return (
      <Tooltip content={label} side="right" className="lg:hidden">
        <button
          type="button"
          onClick={() => setPreference(next)}
          disabled={resolved === null}
          className={cn(sidebarItemClassName(false), "w-full cursor-pointer")}
        >
          <Icon className="size-4.5 shrink-0" aria-hidden />
          <span className="flex-1 truncate text-left max-lg:sr-only">
            {resolved === "dark" ? "Light theme" : "Dark theme"}
          </span>
        </button>
      </Tooltip>
    );
  }

  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        disabled={resolved === null}
        onClick={() => setPreference(next)}
      >
        <Icon />
      </Button>
    </Tooltip>
  );
}
