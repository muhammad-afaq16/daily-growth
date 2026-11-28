/**
 * Turns low-level errors (mostly Dexie/IndexedDB) into messages a person can
 * act on. Pure, so it's unit-tested and shared by every error surface.
 */
export type ErrorKind =
  | "storage-unavailable" // IndexedDB missing/blocked (some private modes, disabled site data)
  | "updated-elsewhere" // another tab upgraded the database; this tab is stale
  | "storage-full" // quota exceeded
  | "validation" // our own input checks (already readable)
  | "unknown";

export interface FriendlyError {
  kind: ErrorKind;
  title: string;
  message: string;
}

function namesOf(error: unknown): string[] {
  const names: string[] = [];
  let current: unknown = error;
  // Dexie wraps the original DOMException in `inner`.
  for (let depth = 0; current && depth < 4; depth++) {
    if (typeof current === "object") {
      const { name, inner } = current as { name?: unknown; inner?: unknown };
      if (typeof name === "string") names.push(name);
      current = inner;
    } else break;
  }
  return names;
}

export function describeError(error: unknown): FriendlyError {
  const names = namesOf(error);
  const has = (...candidates: string[]) => candidates.some((c) => names.includes(c));
  const message = error instanceof Error ? error.message : "";

  if (has("QuotaExceededError")) {
    return {
      kind: "storage-full",
      title: "Your device is out of storage",
      message: "Free up some space, then try again. Exporting a backup from Settings keeps your data safe meanwhile.",
    };
  }
  if (has("VersionError", "UpgradeError", "DatabaseClosedError")) {
    return {
      kind: "updated-elsewhere",
      title: "The app was updated in another tab",
      message: "Reload this tab to continue. Nothing you saved has been lost.",
    };
  }
  if (has("MissingAPIError", "OpenFailedError", "InvalidStateError", "SecurityError", "UnknownError")) {
    return {
      kind: "storage-unavailable",
      title: "Your data can't be opened in this browser",
      message:
        "The browser is blocking local storage. This happens in some private windows or when site data is disabled. Open the app in a normal window, or allow site data, then reload.",
    };
  }
  // Errors we throw ourselves are already written for people.
  const ours = error instanceof Error && (error.name === "Error" || error.name === "BackupError");
  if (error instanceof RangeError || (ours && message)) {
    return { kind: "validation", title: "That didn't work", message };
  }
  return {
    kind: "unknown",
    title: "Something went wrong",
    message: "Please try again. If it keeps happening, reload the page — your saved data is stored on this device.",
  };
}

/** One readable sentence for inline save errors. */
export function errorMessage(error: unknown): string {
  return describeError(error).message;
}
