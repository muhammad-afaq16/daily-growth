/**
 * Turns low-level errors (Supabase, network) into messages a person can act
 * on. Pure; shared by every error surface.
 */
export type ErrorKind =
  | "offline" // no connection / Supabase unreachable
  | "signed-out" // session expired or revoked
  | "validation" // our own input checks and database rules (already readable)
  | "unknown";

export interface FriendlyError {
  kind: ErrorKind;
  title: string;
  message: string;
}

/**
 * A failed Supabase request. supabase-js *returns* errors as plain objects;
 * `unwrap` in `@/lib/db/supabase` throws them as this class.
 * `status` 0 means the request never reached the server.
 */
export class DatabaseError extends Error {
  override name = "DatabaseError";
  readonly code: string;
  readonly status: number;

  constructor({ message, code, status }: { message: string; code?: string | null; status: number }) {
    super(message);
    this.code = code ?? "";
    this.status = status;
  }
}

/** Postgres/PostgREST codes meaning "you're not (or no longer) signed in". */
const SIGNED_OUT_CODES = new Set([
  "28000", // raised by private.require_user()
  "PGRST301", // JWT invalid or expired
  "PGRST303", // JWT claims invalid
]);

/** Errors our SQL functions raise on purpose; their messages are written for people. */
const RAISED_BY_US = "P0001";

const OFFLINE: FriendlyError = {
  kind: "offline",
  title: "Can't reach the server",
  message: "Check your internet connection, then try again. Nothing you'd already saved has been lost.",
};

const SIGNED_OUT: FriendlyError = {
  kind: "signed-out",
  title: "You've been signed out",
  message: "Your session has ended. Reload the page and sign in again to continue.",
};

function describeDatabaseError(error: DatabaseError): FriendlyError {
  if (error.status === 0) return OFFLINE;
  if (error.status === 401 || SIGNED_OUT_CODES.has(error.code)) return SIGNED_OUT;
  if (error.code === RAISED_BY_US && error.message) {
    return { kind: "validation", title: "That didn't work", message: error.message };
  }
  if (error.code.startsWith("23")) {
    // integrity constraint (check, unique, not null…)
    return {
      kind: "validation",
      title: "That didn't work",
      message: "That change isn't allowed. Check what you entered and try again.",
    };
  }
  return {
    kind: "unknown",
    title: "Something went wrong",
    message: "The server couldn't complete that request. Please try again in a moment.",
  };
}

export function describeError(error: unknown): FriendlyError {
  if (error instanceof DatabaseError) return describeDatabaseError(error);

  const isBrowser = typeof navigator !== "undefined";
  // fetch() rejects with a TypeError when the network is down.
  if ((isBrowser && navigator.onLine === false) || (error instanceof TypeError && /fetch|network/i.test(error.message))) {
    return OFFLINE;
  }

  const message = error instanceof Error ? error.message : "";

  // Errors we throw ourselves are already written for people.
  const ours = error instanceof Error && error.name === "Error";
  if (error instanceof RangeError || (ours && message)) {
    return { kind: "validation", title: "That didn't work", message };
  }
  return {
    kind: "unknown",
    title: "Something went wrong",
    message: "Please try again. If it keeps happening, reload the page.",
  };
}

/** One readable sentence for inline save errors. */
export function errorMessage(error: unknown): string {
  return describeError(error).message;
}
