"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck, ServerCrash } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import {
  MIN_PASSWORD_LENGTH,
  sendPasswordReset,
  signInWithPassword,
  signUpWithPassword,
} from "@/lib/auth/actions";
import { describeAuthError } from "@/lib/auth/errors";
import { safeNextPath } from "@/lib/auth/redirect";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { AuthCard, AuthLoading, Field, formValue } from "./shared";

type Mode = "sign-in" | "sign-up" | "forgot";

const COPY: Record<Mode, { title: string; description: string; submit: string }> = {
  "sign-in": {
    title: "Sign in",
    description: "Welcome back. Your checklist and journal are private to your account.",
    submit: "Sign in",
  },
  "sign-up": {
    title: "Create your account",
    description: "Your answers and reflections are stored privately and only you can see them.",
    submit: "Create account",
  },
  forgot: {
    title: "Reset your password",
    description: "Enter your account email and we'll send you a link to choose a new password.",
    submit: "Send reset link",
  },
};

function initialMode(value: string | null): Mode {
  return value === "sign-up" || value === "forgot" ? value : "sign-in";
}

/** Sign in, sign up and "forgot password" on one screen. Reads ?next=, ?mode=, ?reason=. */
export function LoginFeature() {
  const params = useSearchParams();
  const router = useRouter();
  const auth = useAuth();
  const next = safeNextPath(params.get("next"));

  const [mode, setMode] = useState<Mode>(() => initialMode(params.get("mode")));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);

  // Signed in (now or already): continue to where the user was going.
  useEffect(() => {
    if (auth.status === "signed-in") router.replace(next);
  }, [auth.status, next, router]);

  if (auth.status === "unavailable") {
    return (
      <Card role="alert">
        <EmptyState icon={ServerCrash} title="Sign-in isn't set up" description={auth.message} />
      </Card>
    );
  }
  if (auth.status !== "signed-out") return <AuthLoading />;

  if (sentTo) {
    return (
      <Card role="status">
        <EmptyState
          icon={MailCheck}
          title="Check your inbox"
          description={
            sentTo.kind === "confirm"
              ? `We sent a confirmation link to ${sentTo.email}. Open it in this browser to finish creating your account.`
              : `If an account exists for ${sentTo.email}, a reset link is on its way. Open it in this browser.`
          }
          action={
            <Button size="sm" variant="outline" onClick={() => switchTo("sign-in")}>
              Back to sign in
            </Button>
          }
        />
      </Card>
    );
  }

  function switchTo(nextMode: Mode) {
    setMode(nextMode);
    setError(null);
    setSentTo(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = formValue(form, "email");
    const password = formValue(form, "password");
    setPending(true);
    setError(null);
    try {
      if (mode === "sign-in") {
        await signInWithPassword(email, password);
        // The effect above redirects once the session arrives.
      } else if (mode === "sign-up") {
        const { needsConfirmation } = await signUpWithPassword(email, password);
        if (needsConfirmation) setSentTo({ email, kind: "confirm" });
      } else {
        await sendPasswordReset(email);
        setSentTo({ email, kind: "reset" });
      }
    } catch (e) {
      setError(describeAuthError(e));
    } finally {
      setPending(false);
    }
  }

  const copy = COPY[mode];
  const showSignedOutNotice = params.get("reason") === "signed-out" && mode === "sign-in" && !error;

  return (
    <AuthCard title={copy.title} description={copy.description}>
      {showSignedOutNotice && (
        <Alert tone="info" title="You've been signed out" role="status">
          Your session ended. Sign in again to continue where you left off.
        </Alert>
      )}
      {error && (
        <Alert tone="destructive" title="That didn't work" role="alert">
          {error}
        </Alert>
      )}

      {/* key: reset fields' autofill hints when switching modes */}
      <form key={mode} onSubmit={submit} className="flex flex-col gap-4">
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" autoFocus />
        {mode !== "forgot" && (
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            minLength={mode === "sign-up" ? MIN_PASSWORD_LENGTH : undefined}
            hint={mode === "sign-up" ? `At least ${MIN_PASSWORD_LENGTH} characters.` : undefined}
          />
        )}
        <Button type="submit" disabled={pending} className="w-full">
          {pending && <Spinner />} {copy.submit}
        </Button>
      </form>

      <div className="flex flex-col items-center gap-1 border-t pt-4 text-sm">
        {mode === "sign-in" && (
          <>
            <LinkButton onClick={() => switchTo("forgot")}>Forgot your password?</LinkButton>
            <p className="text-muted-foreground">
              New here? <LinkButton onClick={() => switchTo("sign-up")}>Create an account</LinkButton>
            </p>
          </>
        )}
        {mode !== "sign-in" && (
          <p className="text-muted-foreground">
            {mode === "sign-up" ? "Already have an account? " : "Remembered it? "}
            <LinkButton onClick={() => switchTo("sign-in")}>Sign in</LinkButton>
          </p>
        )}
      </div>
    </AuthCard>
  );
}

function LinkButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {children}
    </button>
  );
}
