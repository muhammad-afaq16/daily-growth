import type { Metadata } from "next";
import AnalyticsFeature from "@/features/analytics";
import { Page, PageHeader } from "@/components/layout/page";

export const metadata: Metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return (
    <Page>
      <PageHeader
        title="Analytics"
        description="Patterns across your weeks and months, based only on what you have recorded."
      />
      <AnalyticsFeature />
    </Page>
  );
}
