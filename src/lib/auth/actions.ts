import { getSupabase } from "@/lib/supabase/client";

/**
 * Email + password auth. Each function throws on failure; show the error
 * with `describeAuthError`. Success is observed through `useAuth()`.
 */

/** Minimum length we ask for (Supabase's own default is 6; the project setting can raise it). */
export const MIN_PASSWORD_LENGTH = 8;

/** Where email links (confirm sign-up, reset password) send the user back to. */
function linkTarget(path: string): string {
  return new URL(path, window.location.origin).toString();
}

export function validateNewPassword(password: string, confirmation?: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
  }
  if (confirmation !== undefined && password !== confirmation) {
    throw new Error("The two passwords don't match.");
  }
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

/**
 * Creates an account. When the project requires email confirmation there is
 * no session yet and the user must open the link we emailed.
 *
 * For privacy, Supabase answers the same way when the email is already
 * registered, so the UI shows the same "check your inbox" message.
 */
export async function signUpWithPassword(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  validateNewPassword(password);
  const { data, error } = await getSupabase().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: linkTarget("/auth/callback") },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: linkTarget("/auth/reset-password"),
  });
  if (error) throw error;
}

/** Sets a new password for the signed-in user (after a reset link, or from Settings). */
export async function updatePassword(password: string, confirmation: string): Promise<void> {
  validateNewPassword(password, confirmation);
  const { error } = await getSupabase().auth.updateUser({ password });
  if (error) throw error;
}
