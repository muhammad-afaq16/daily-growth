import type { Metadata } from "next";
import DashboardFeature from "@/features/dashboard";
import { Page, PageHeader } from "@/components/layout/page";
import { TodayLabel } from "@/components/layout/today-label";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Page>
      <PageHeader
        eyebrow={<TodayLabel />}
        title="Dashboard"
        description="An overview of today and how you are growing."
      />
      <DashboardFeature />
    </Page>
  );
}
