import Link from "next/link";
import { Compass } from "lucide-react";
import { Page } from "@/components/layout/page";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <Page>
      <Card>
        <EmptyState
          icon={Compass}
          title="Page not found"
          description="This page doesn't exist. Your checklist and journal are just a tap away."
          action={
            <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>
              Go to dashboard
            </Link>
          }
        />
      </Card>
    </Page>
  );
}
