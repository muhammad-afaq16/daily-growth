"use client";

import { Check, Minus, X } from "lucide-react";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import type { AnswerStatus, GoodAnswer } from "@/types";
import { isAnswerStatus } from "@/lib/scoring";
import { cn } from "@/lib/utils";

const OPTIONS: { value: AnswerStatus; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "na", label: "N/A" },
];

/**
 * Yes / No / N/A as a single-select toggle group:
 * - arrow keys move between options, Tab moves to the next question;
 * - pressing the selected option again clears it (back to unanswered);
 * - the good answer shows ✓ and the other ✗, so meaning never relies on colour.
 */
export function AnswerControl({
  value,
  goodAnswer,
  labelledBy,
  onChange,
}: {
  value: AnswerStatus | undefined;
  goodAnswer: GoodAnswer;
  /** id of the element holding the question text. */
  labelledBy: string;
  onChange: (value: AnswerStatus | null) => void;
}) {
  return (
    <ToggleGroup
      value={value ? [value] : []}
      onValueChange={(next) => onChange(isAnswerStatus(next[0]) ? next[0] : null)}
      aria-labelledby={labelledBy}
      className="grid w-full shrink-0 grid-cols-3 gap-1 rounded-lg bg-muted p-1 sm:w-auto"
    >
      {OPTIONS.map((option) => {
        const tone = option.value === "na" ? "na" : option.value === goodAnswer ? "good" : "missed";
        const Icon = tone === "good" ? Check : tone === "missed" ? X : Minus;
        return (
          <Toggle
            key={option.value}
            value={option.value}
            className={cn(
              "flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors outline-none select-none sm:h-9 sm:min-w-[4.75rem]",
              "hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
              tone === "good" && "data-pressed:bg-success data-pressed:text-success-foreground",
              tone === "missed" && "data-pressed:bg-warning data-pressed:text-warning-foreground",
              tone === "na" &&
                "data-pressed:bg-card data-pressed:text-foreground data-pressed:shadow-xs data-pressed:ring-1 data-pressed:ring-border"
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {option.label}
          </Toggle>
        );
      })}
    </ToggleGroup>
  );
}
