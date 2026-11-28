"use client";

import { useEffect } from "react";
import Link from "next/link";
import { DatabaseZap, HardDrive, RefreshCw, TriangleAlert } from "lucide-react";
import { describeError, type ErrorKind } from "@/lib/errors";
import { Page } from "@/components/layout/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

const ICONS: Record<ErrorKind, typeof TriangleAlert> = {
  "storage-unavailable": DatabaseZap,
  "updated-elsewhere": RefreshCw,
  "storage-full": HardDrive,
  validation: TriangleAlert,
  unknown: TriangleAlert,
};

/**
 * Route-level error boundary: a failed database read shows a clear,
 * actionable message inside the normal app shell instead of a blank page.
 */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const friendly = describeError(error);
  const reloadFirst = friendly.kind === "updated-elsewhere" || friendly.kind === "storage-unavailable";

  return (
    <Page>
      <Card role="alert">
        <EmptyState
          icon={ICONS[friendly.kind]}
          title={friendly.title}
          description={friendly.message}
          action={
            <>
              {reloadFirst ? (
                <Button size="sm" onClick={() => window.location.reload()}>
                  Reload page
                </Button>
              ) : (
                <Button size="sm" onClick={() => retry()}>
                  Try again
                </Button>
              )}
              <Link href="/dashboard" className={buttonVariants({ size: "sm", variant: "outline" })}>
                Go to dashboard
              </Link>
            </>
          }
        />
      </Card>
    </Page>
  );
}
