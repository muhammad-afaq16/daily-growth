"use client";

import { useCallback, useState } from "react";
import type { SaveIndicatorStatus } from "@/components/save-indicator";

export type SaveStatus = Exclude<SaveIndicatorStatus, "dirty">;

/**
 * Tracks background writes so the UI can say "Saving…", "Saved" or
 * "Couldn't save" (with a retry) instead of failing silently.
 */
export function useSaveQueue() {
  const [pending, setPending] = useState(0);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<{ message: string; retry: () => void } | null>(null);

  const run = useCallback(function run(operation: () => Promise<void>) {
    setPending((n) => n + 1);
    setError(null);
    operation()
      .then(() => setSaved(true))
      .catch((e: unknown) => {
        console.error("Save failed", e);
        setError({
          message: e instanceof Error ? e.message : "Your answer couldn't be saved.",
          retry: () => run(operation),
        });
      })
      .finally(() => setPending((n) => n - 1));
  }, []);

  const status: SaveStatus = pending > 0 ? "saving" : error ? "error" : saved ? "saved" : "idle";
  return { run, status, error };
}
