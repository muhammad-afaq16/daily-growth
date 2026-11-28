import { Suspense } from "react";
import type { Metadata } from "next";
import ChecklistFeature, { ChecklistSkeleton } from "@/features/checklist";
import { Page, PageHeader } from "@/components/layout/page";

export const metadata: Metadata = { title: "Daily Checklist" };

export default function DailyChecklistPage() {
  return (
    <Page>
      <PageHeader
        title="Daily Checklist"
        description="Answer honestly: Yes, No, or N/A when a question doesn't apply. Tap an answer again to clear it."
      />
      {/* The feature reads ?date=, so it renders on the client inside Suspense. */}
      <Suspense fallback={<ChecklistSkeleton />}>
        <ChecklistFeature />
      </Suspense>
    </Page>
  );
}
