import { Suspense } from "react";
import type { Metadata } from "next";
import HistoryFeature, { HistorySkeleton } from "@/features/history";
import { Page, PageHeader } from "@/components/layout/page";

export const metadata: Metadata = { title: "History" };

export default function HistoryPage() {
  return (
    <Page>
      <PageHeader title="History" description="Revisit any day's checklist and reflection, exactly as you recorded it." />
      {/* The feature reads ?date=, so it renders on the client inside Suspense. */}
      <Suspense fallback={<HistorySkeleton />}>
        <HistoryFeature />
      </Suspense>
    </Page>
  );
}
