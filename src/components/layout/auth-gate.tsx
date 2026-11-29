"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ServerCrash } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { loginHref } from "@/lib/auth/redirect";
import { ACCOUNT_KEY } from "@/lib/data-cache";
import { ensureAccount } from "@/lib/db/account";
import { describeError } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { Brand } from "./brand";

/**
 * Renders the app only for a signed-in user whose account is ready.
 * Signed-out visitors are sent to /login, which brings them back to this
 * page afterwards. This is a UX guard; the data itself is protected by Row
 * Level Security in Supabase.
 */
export function AuthGate({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.status !== "signed-out") return;
    const here = `${window.location.pathname}${window.location.search}`;
    router.replace(loginHref(here, auth.endedElsewhere));
  }, [auth, router]);

  if (auth.status === "signed-in") return <AccountReady userId={auth.user.id}>{children}</AccountReady>;

  return (
    <GateScreen>
      {auth.status === "unavailable" ? (
        <Card role="alert" className="w-full max-w-sm">
          <EmptyState icon={ServerCrash} title="The app can't connect" description={auth.message} />
        </Card>
      ) : (
        <Status>{auth.status === "signed-out" ? "Taking you to sign in…" : "Loading your account…"}</Status>
      )}
    </GateScreen>
  );
}

/** Creates settings and the starter question bank on first sign-in, then shows the app. */
function AccountReady({ userId, children }: { userId: string; children: React.ReactNode }) {
  const account = useQuery({
    queryKey: [ACCOUNT_KEY, userId],
    queryFn: ensureAccount,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    throwOnError: false,
  });

  if (account.isSuccess) return children;

  if (account.isError && !account.isFetching) {
    const friendly = describeError(account.error);
    return (
      <GateScreen>
        <Card role="alert" className="w-full max-w-sm">
          <EmptyState
            icon={ServerCrash}
            title={friendly.title}
            description={friendly.message}
            action={
              <Button size="sm" onClick={() => void account.refetch()}>
                Try again
              </Button>
            }
          />
        </Card>
      </GateScreen>
    );
  }

  return (
    <GateScreen>
      <Status>Loading your data…</Status>
    </GateScreen>
  );
}

function GateScreen({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
      <Brand />
      {children}
    </main>
  );
}

function Status({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-muted-foreground" role="status">
      <Spinner /> {children}
    </p>
  );
}
