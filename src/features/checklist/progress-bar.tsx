"use client";

import { CornerDownRight } from "lucide-react";
import type { DateKey } from "@/types";
import type { DaySummary } from "@/lib/scoring";
import { toPercent } from "@/lib/scoring";
import { DateNavigator } from "@/components/date-navigator";
import { SaveIndicator } from "@/components/save-indicator";
import { StickyBar } from "@/components/sticky-bar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import type { SaveStatus } from "@/hooks/use-save-queue";

/** Date navigation, progress, save status and a jump to the next question. */
export function ChecklistProgressBar({
  date,
  today,
  summary,
  saveStatus,
  onRetry,
  onDateChange,
  onNextUnanswered,
}: {
  date: DateKey;
  today: DateKey;
  summary: DaySummary;
  saveStatus: SaveStatus;
  onRetry?: () => void;
  onDateChange: (date: DateKey) => void;
  onNextUnanswered: (() => void) | null;
}) {
  const expected = summary.expected ?? 0;

  return (
    <StickyBar>
      <div className="flex items-center justify-between gap-2">
        <DateNavigator date={date} max={today} onChange={onDateChange} />
        <SaveIndicator status={saveStatus} onRetry={onRetry} />
      </div>

      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="type-caption text-muted-foreground" aria-live="polite">
            {summary.isComplete ? (
              <span className="font-medium text-success">All {expected} answered</span>
            ) : (
              <>
                <span className="font-medium text-foreground tabular-nums">
                  {summary.answered} of {expected}
                </span>{" "}
                answered
              </>
            )}
            {summary.na > 0 && ` · ${summary.na} N/A`}
          </p>
          <Progress
            value={toPercent(summary.completion) ?? 0}
            tone={summary.isComplete ? "success" : "primary"}
            aria-label="Checklist completion"
          />
        </div>
        {onNextUnanswered && (
          <Button variant="outline" size="sm" onClick={onNextUnanswered} className="shrink-0">
            <CornerDownRight aria-hidden />
            Next unanswered
          </Button>
        )}
      </div>
    </StickyBar>
  );
}
