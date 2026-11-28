"use client";

import { useSyncExternalStore } from "react";
import { getAuthSnapshot, getServerAuthSnapshot, subscribeAuth, type AuthState } from "@/lib/auth/session";

/** The current auth state; "loading" during prerender and until Supabase reports the session. */
export function useAuth(): AuthState {
  return useSyncExternalStore(subscribeAuth, getAuthSnapshot, getServerAuthSnapshot);
}
