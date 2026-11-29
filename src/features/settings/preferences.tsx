"use client";

import type { Day } from "date-fns";
import { Monitor, Moon, Sun } from "lucide-react";
import { useData } from "@/hooks/use-data";
import { useSaveQueue } from "@/hooks/use-save-queue";
import { useTheme } from "@/hooks/use-theme";
import type { ThemePreference } from "@/lib/theme";
import { isWeekday } from "@/lib/dates";
import { SETTINGS_KEY, loadSettings, updateSettings } from "@/lib/db/settings";
import { SaveIndicator } from "@/components/save-indicator";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const THEMES: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const DAY_START_HOURS = [0, 1, 2, 3, 4, 5, 6];
const WEEK_STARTS: { value: Day; label: string }[] = [
  { value: 1, label: "Monday" },
  { value: 6, label: "Saturday" },
  { value: 0, label: "Sunday" },
];

const hourLabel = (hour: number) => (hour === 0 ? "12:00 AM (midnight)" : `${hour}:00 AM`);

export function Preferences() {
  const settings = useData(SETTINGS_KEY, loadSettings);
  const { preference, setPreference } = useTheme();
  const save = useSaveQueue();

  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p id="theme-label" className="type-label">
            Appearance
          </p>
          <div role="group" aria-labelledby="theme-label" className="inline-flex w-full rounded-lg bg-muted p-1 sm:w-fit">
            {THEMES.map((theme) => (
              <Button
                key={theme.value}
                size="sm"
                variant={preference === theme.value ? "outline" : "ghost"}
                aria-pressed={preference === theme.value}
                onClick={() => setPreference(theme.value)}
                className={cn("flex-1 sm:flex-none", preference === theme.value && "shadow-xs")}
              >
                <theme.icon aria-hidden /> {theme.label}
              </Button>
            ))}
          </div>
          <p className="type-caption text-muted-foreground">
            System follows your device. Saved on this device only.
          </p>
        </div>

        {!settings ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="grid gap-6 border-t pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="day-start">New day starts at</Label>
              <NativeSelect
                id="day-start"
                value={settings.dayStartHour}
                aria-describedby="day-start-hint"
                onChange={(e) => save.run(() => updateSettings({ dayStartHour: Number(e.target.value) }))}
              >
                {/* Keep a custom stored value selectable even if it's outside the list. */}
                {[...new Set([...DAY_START_HOURS, settings.dayStartHour])].sort((a, b) => a - b).map((hour) => (
                  <option key={hour} value={hour}>
                    {hourLabel(hour)}
                  </option>
                ))}
              </NativeSelect>
              <p id="day-start-hint" className="type-caption text-muted-foreground">
                Answers before this time count for the previous day, so finishing your checklist after
                midnight still counts for the right night.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="week-start">Week starts on</Label>
              <NativeSelect
                id="week-start"
                value={settings.weekStartsOn}
                aria-describedby="week-start-hint"
                onChange={(e) => {
                  const weekStartsOn = Number(e.target.value);
                  if (isWeekday(weekStartsOn)) save.run(() => updateSettings({ weekStartsOn }));
                }}
              >
                {WEEK_STARTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
              <p id="week-start-hint" className="type-caption text-muted-foreground">
                Used by the weekly views on the Dashboard, History and Analytics.
              </p>
            </div>
            <div className="sm:col-span-2">
              <SaveIndicator status={save.status} onRetry={save.error?.retry} idleText="Changes save immediately" />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
