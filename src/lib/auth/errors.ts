import { isAuthError, isAuthRetryableFetchError, isAuthWeakPasswordError } from "@supabase/supabase-js";
import { SupabaseConfigError } from "@/lib/supabase/config";

const NETWORK =
  "Can't reach the server. Check your internet connection and try again.";

/** Supabase Auth error codes → what the person should do. */
const BY_CODE: Record<string, string> = {
  invalid_credentials: "Email or password is incorrect.",
  email_not_confirmed: "Please confirm your email first. Open the link we sent to your inbox.",
  user_already_exists: "An account with this email already exists. Sign in instead.",
  email_exists: "An account with this email already exists. Sign in instead.",
  same_password: "Your new password must be different from the current one.",
  over_email_send_rate_limit: "Too many emails sent. Please wait a few minutes and try again.",
  over_request_rate_limit: "Too many attempts. Please wait a minute and try again.",
  signup_disabled: "Creating new accounts is turned off for this app.",
  email_provider_disabled: "Email sign-in is turned off for this app.",
  email_address_invalid: "Enter a valid email address.",
  session_not_found: "Your session has ended. Please sign in again.",
  session_expired: "Your session has ended. Please sign in again.",
  refresh_token_not_found: "Your session has ended. Please sign in again.",
  reauthentication_needed: "For your security, sign out and sign in again before changing your password.",
};

const WEAK_REASONS: Record<string, string> = {
  length: "Use a longer password.",
  characters: "Use a mix of upper- and lowercase letters, numbers and symbols.",
  pwned: "This password has appeared in a data breach. Choose a different one.",
};

/** One readable sentence for any error from sign-in, sign-up or password flows. Pure. */
export function describeAuthError(error: unknown): string {
  if (error instanceof SupabaseConfigError) return error.message;
  if (isAuthRetryableFetchError(error)) return NETWORK;
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) return NETWORK;

  if (isAuthWeakPasswordError(error)) {
    const tips = error.reasons.map((reason) => WEAK_REASONS[reason]).filter(Boolean);
    return ["That password is too weak.", ...tips].join(" ");
  }
  if (isAuthError(error)) {
    if (error.code && BY_CODE[error.code]) return BY_CODE[error.code];
    if (error.message) return error.message;
  }
  if (error instanceof Error && error.name === "Error" && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
