"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LinkIcon } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { HOME_PATH, readLinkError } from "@/lib/auth/redirect";
import { AuthLoading, AuthMessage } from "./shared";

/**
 * Landing page for the "confirm your email" link. Supabase's client reads
 * the `?code=` in the URL by itself and signs the user in; this page waits
 * for that, then continues to the app.
 */
export function AuthCallbackFeature() {
  const auth = useAuth();
  const router = useRouter();
  // Read once on the client (the URL is gone after redirecting).
  const [linkError] = useState(() =>
    typeof window === "undefined" ? null : readLinkError(window.location.search, window.location.hash)
  );

  useEffect(() => {
    if (auth.status === "signed-in") router.replace(HOME_PATH);
  }, [auth.status, router]);

  // "loading" first: it is what was prerendered, so hydration always matches.
  if (auth.status === "loading" || auth.status === "signed-in") {
    return <AuthLoading label="Confirming your email…" />;
  }

  return (
    <AuthMessage
      role="alert"
      icon={LinkIcon}
      title="We couldn't sign you in with this link"
      description={
        <>
          {linkError
            ? `${linkError}. `
            : "The link may have expired or already been used, or it was opened in a different browser from the one you signed up in. "}
          Your email may already be confirmed, so try signing in.
        </>
      }
      href="/login"
      action="Go to sign in"
    />
  );
}
