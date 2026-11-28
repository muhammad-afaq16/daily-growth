"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { signOut } from "@/lib/auth/session";
import { describeAuthError } from "@/lib/auth/errors";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

export function Account() {
  const auth = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setError(null);
    try {
      await signOut(); // the sign-in gate then redirects to /login
    } catch (e) {
      setError(describeAuthError(e));
      setPending(false);
    }
  }

  const email = auth.status === "signed-in" ? auth.user.email : undefined;

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <p>
          Signed in as <span className="font-medium break-all">{email ?? "…"}</span>
        </p>
        {error && (
          <Alert tone="destructive" title="Couldn't sign out" role="alert">
            {error}
          </Alert>
        )}
      </CardContent>
      <CardFooter className="flex-wrap">
        <Link href="/auth/reset-password" className={buttonVariants({ variant: "outline" })}>
          <KeyRound aria-hidden /> Change password
        </Link>
        <Button variant="outline" onClick={handleSignOut} disabled={pending}>
          {pending ? <Spinner /> : <LogOut aria-hidden />} Sign out
        </Button>
      </CardFooter>
    </Card>
  );
}
