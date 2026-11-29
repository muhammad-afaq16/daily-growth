import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase/client";
import { clearData } from "@/lib/data-cache";
import { describeAuthError } from "./errors";

/**
 * The signed-in user, kept as a tiny external store so any component can
 * read it with `useAuth()` (useSyncExternalStore) without a context provider.
 *
 * Supabase keeps the session in localStorage, refreshes the access token
 * before it expires and syncs sign-in/out across tabs; this store just
 * mirrors its `onAuthStateChange` events.
 */
export type AuthState =
  | { status: "loading" }
  | { status: "signed-in"; user: User }
  /** `endedElsewhere`: signed out by token expiry or another tab, not by this tab's button. */
  | { status: "signed-out"; endedElsewhere: boolean }
  /** Supabase isn't configured (missing/invalid env values). */
  | { status: "unavailable"; message: string };

const LOADING: AuthState = { status: "loading" };

let state: AuthState = LOADING;
let started = false;
let signingOut = false;
const listeners = new Set<() => void>();

const userIdOf = (s: AuthState) => (s.status === "signed-in" ? s.user.id : null);

function setState(next: AuthState) {
  // Never let one account's cached data be shown to another (or after sign-out).
  if (userIdOf(next) !== userIdOf(state) && state.status !== "loading") clearData();
  state = next;
  for (const listener of listeners) listener();
}

function start() {
  if (started) return;
  started = true;

  let supabase;
  try {
    supabase = getSupabase();
  } catch (error) {
    setState({ status: "unavailable", message: describeAuthError(error) });
    return;
  }

  // The first event is INITIAL_SESSION, sent after any sign-in link in the
  // URL (?code=…) has been exchanged — so "loading" ends with the real answer.
  supabase.auth.onAuthStateChange((event, session) => {
    if (session) {
      // Token refreshes keep the same user; skip them to avoid app-wide re-renders.
      if (event === "TOKEN_REFRESHED" && state.status === "signed-in" && state.user.id === session.user.id) return;
      setState({ status: "signed-in", user: session.user });
    } else {
      setState({
        status: "signed-out",
        endedElsewhere: event === "SIGNED_OUT" && state.status === "signed-in" && !signingOut,
      });
      signingOut = false;
    }
  });
}

export function subscribeAuth(listener: () => void): () => void {
  listeners.add(listener);
  start();
  return () => listeners.delete(listener);
}

export const getAuthSnapshot = (): AuthState => state;
/** Prerendering and hydration always start from "loading". */
export const getServerAuthSnapshot = (): AuthState => LOADING;

/**
 * Signs out this device. "local" scope clears the session before contacting
 * the server, so it works offline too; a failed server revoke is harmless
 * (the refresh token simply expires).
 */
export async function signOut(): Promise<void> {
  signingOut = true;
  await getSupabase().auth.signOut({ scope: "local" });
}
