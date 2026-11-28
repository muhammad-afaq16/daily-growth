"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

/** Flips between light and dark. "Follow system" lives in Settings → Appearance. */
export function ThemeToggle() {
  const { resolved, setPreference } = useTheme();
  const next = resolved === "dark" ? "light" : "dark";
  const label = `Switch to ${next} theme`;

  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        disabled={resolved === null}
        onClick={() => setPreference(next)}
      >
        {resolved === "dark" ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  );
}
