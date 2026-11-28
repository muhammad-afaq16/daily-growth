"use client";

import { format } from "date-fns";
import { Check, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export type SaveIndicatorStatus = "idle" | "dirty" | "saving" | "saved" | "error";

/** Compact, live-announced save state for auto-saving screens. */
export function SaveIndicator({
  status,
  savedAt,
  onRetry,
  idleText = "Saves automatically",
}: {
  status: SaveIndicatorStatus;
  savedAt?: number | null;
  onRetry?: () => void;
  idleText?: string;
}) {
  if (status === "error") {
    return (
      <div role="alert" className="flex shrink-0 items-center gap-2 type-caption text-destructive">
        <CircleAlert className="size-4" aria-hidden />
        <span className="font-medium">Not saved</span>
        {onRetry && (
          <Button variant="outline" size="xs" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }
  return (
    <p className="flex shrink-0 items-center gap-1.5 type-caption text-muted-foreground" aria-live="polite">
      {status === "dirty" && <span>Unsaved changes</span>}
      {status === "saving" && (
        <>
          <Spinner className="size-3.5" /> Saving…
        </>
      )}
      {status === "saved" && (
        <>
          <Check className="size-3.5 text-success" aria-hidden />
          {savedAt ? `Saved at ${format(savedAt, "h:mm a")}` : "Saved"}
        </>
      )}
      {status === "idle" && <span className="max-sm:sr-only">{idleText}</span>}
    </p>
  );
}
