"use client";

import { useState } from "react";
import { CircleCheck, LinkIcon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { MIN_PASSWORD_LENGTH, updatePassword } from "@/lib/auth/actions";
import { describeAuthError } from "@/lib/auth/errors";
import { HOME_PATH, readLinkError } from "@/lib/auth/redirect";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { AuthCard, AuthLoading, AuthMessage, Field, formValue } from "./shared";

/**
 * Choose a new password. Reached from the reset email (Supabase signs the
 * user in from the link's `?code=`) or from Settings while signed in.
 */
export function ResetPasswordFeature() {
  const auth = useAuth();
  const [linkError] = useState(() =>
    typeof window === "undefined" ? null : readLinkError(window.location.search, window.location.hash)
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <AuthMessage
        role="status"
        icon={CircleCheck}
        title="Password updated"
        description="Use your new password the next time you sign in."
        href={HOME_PATH}
        action="Continue to dashboard"
      />
    );
  }
  // "loading" first: it is what was prerendered, so hydration always matches.
  if (auth.status === "loading") return <AuthLoading />;
  if (linkError || auth.status === "signed-out" || auth.status === "unavailable") {
    return (
      <AuthMessage
        role="alert"
        icon={LinkIcon}
        title="This reset link doesn't work"
        description={
          <>
            {linkError ? `${linkError}. ` : "It may have expired or already been used, or it was opened in a different browser from the one you requested it in. "}
            Request a new link and open it in this browser.
          </>
        }
        href="/login?mode=forgot"
        action="Request a new link"
      />
    );
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await updatePassword(formValue(form, "password"), formValue(form, "confirm"));
      setDone(true);
    } catch (e) {
      setError(describeAuthError(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthCard title="Choose a new password" description={`For ${auth.user.email ?? "your account"}.`}>
      {error && (
        <Alert tone="destructive" title="Password not changed" role="alert">
          {error}
        </Alert>
      )}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          id="password"
          label="New password"
          type="password"
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          autoFocus
        />
        <Field id="confirm" label="Repeat new password" type="password" autoComplete="new-password" />
        <Button type="submit" disabled={pending} className="w-full">
          {pending && <Spinner />} Save new password
        </Button>
      </form>
    </AuthCard>
  );
}
