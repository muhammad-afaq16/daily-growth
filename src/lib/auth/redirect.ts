/** Where people land after signing in when no other page was requested. */
export const HOME_PATH = "/dashboard";

const BASE = "https://app.invalid";

/**
 * Returns `raw` if it is a same-site path we can safely send someone to after
 * sign-in, otherwise HOME_PATH. Guards against open redirects such as
 * `//evil.com` or `/\evil.com`, and against loops back into the auth pages.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || /[\\\u0000-\u001f]/.test(raw)) return HOME_PATH;
  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return HOME_PATH;
  }
  if (url.origin !== BASE) return HOME_PATH;
  if (url.pathname === "/login" || url.pathname.startsWith("/auth/")) return HOME_PATH;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** `/login`, remembering where to come back to and why the user was sent there. */
export function loginHref(next: string, endedElsewhere = false): string {
  const params = new URLSearchParams();
  const target = safeNextPath(next);
  if (target !== HOME_PATH) params.set("next", target);
  if (endedElsewhere) params.set("reason", "signed-out");
  const query = params.toString();
  return query ? `/login?${query}` : "/login";
}

/**
 * The error Supabase appends to an email link's redirect when the link is
 * invalid or expired (`?error_description=…`, or in the `#hash` for older flows).
 */
export function readLinkError(search: string, hash: string): string | null {
  for (const part of [search, hash]) {
    const params = new URLSearchParams(part.replace(/^[?#]/, ""));
    const message = params.get("error_description") ?? params.get("error");
    if (message) return message.replace(/\+/g, " ");
  }
  return null;
}
