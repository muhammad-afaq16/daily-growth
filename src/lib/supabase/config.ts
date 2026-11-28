/**
 * Validates the public Supabase settings. Pure (takes values, reads no
 * globals) so it can be unit-tested; `client.ts` passes in `process.env`.
 *
 * Only the *public* key belongs here: the legacy "anon" JWT or the newer
 * `sb_publishable_…` key. Both are safe in the browser because Row Level
 * Security decides what each signed-in user can read and write. A secret /
 * service-role key bypasses RLS, so it is rejected outright.
 */
export interface SupabaseConfig {
  url: string;
  key: string;
}

export class SupabaseConfigError extends Error {
  override name = "SupabaseConfigError";
}

const SETUP_HINT = "Add it to .env.local (see .env.example), then restart the dev server or rebuild.";

/** Role claim of a legacy JWT key, or null if the key isn't a readable JWT. */
function jwtRole(key: string): string | null {
  const payload = key.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const role = (JSON.parse(json) as { role?: unknown }).role;
    return typeof role === "string" ? role : null;
  } catch {
    return null;
  }
}

export function readSupabaseConfig(env: { url: string | undefined; key: string | undefined }): SupabaseConfig {
  const url = env.url?.trim();
  const key = env.key?.trim();

  if (!url) throw new SupabaseConfigError(`NEXT_PUBLIC_SUPABASE_URL is not set. ${SETUP_HINT}`);
  if (!key) throw new SupabaseConfigError(`NEXT_PUBLIC_SUPABASE_ANON_KEY is not set. ${SETUP_HINT}`);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new SupabaseConfigError(`NEXT_PUBLIC_SUPABASE_URL is not a valid URL: "${url}".`);
  }
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
    throw new SupabaseConfigError("NEXT_PUBLIC_SUPABASE_URL must use https:// (http is only allowed for localhost).");
  }

  if (key.startsWith("sb_secret_") || jwtRole(key) === "service_role") {
    throw new SupabaseConfigError(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY holds a secret (service-role) key. That key bypasses all security and must never reach the browser. Use the anon or publishable key instead, and rotate the secret key in the Supabase dashboard."
    );
  }

  return { url: parsed.origin, key };
}
