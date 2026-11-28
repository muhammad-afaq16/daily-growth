import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readSupabaseConfig } from "./config";

/**
 * The one Supabase client for the whole app (browser only — the app is a
 * static export, so there is no server code).
 *
 * Created lazily on first use rather than at import time, so prerendering
 * pages at build time never needs the keys and a missing key surfaces as a
 * readable error in the UI instead of crashing the bundle.
 *
 * `process.env.NEXT_PUBLIC_…` must be written out literally: Next.js inlines
 * these values into the bundle at build time and only recognises the exact
 * expression.
 */
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const { url, key } = readSupabaseConfig({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  client = createClient(url, key, {
    auth: {
      persistSession: true, // keep the session in localStorage across reloads
      autoRefreshToken: true,
      detectSessionInUrl: true, // finishes email-confirmation / password-reset links
      flowType: "pkce",
    },
  });
  return client;
}
