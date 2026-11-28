"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ServerCrash } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { loginHref } from "@/lib/auth/redirect";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { Brand } from "./brand";

/**
 * Renders the app only for a signed-in user. Signed-out visitors are sent to
 * /login, which brings them back to this page afterwards. This is a UX
 * guard; the data itself is protected by Row Level Security in Supabase.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status !== "signed-out") return;
    const here = `${window.location.pathname}${window.location.search}`;
    router.replace(loginHref(here, auth.endedElsewhere));
  }, [auth, router]);

  if (auth.status === "signed-in") return children;

  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
      <Brand />
      {auth.status === "unavailable" ? (
        <Card role="alert" className="w-full max-w-sm">
          <EmptyState icon={ServerCrash} title="The app can't connect" description={auth.message} />
        </Card>
      ) : (
        <p className="flex items-center gap-2 text-muted-foreground" role="status">
          <Spinner /> {auth.status === "signed-out" ? "Taking you to sign in…" : "Loading your account…"}
        </p>
      )}
    </main>
  );
}
