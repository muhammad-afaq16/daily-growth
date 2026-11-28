import type { Metadata } from "next";
import SettingsFeature from "@/features/settings";
import { Page, PageHeader } from "@/components/layout/page";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader
        title="Settings"
        description="Manage your categories, questions and data."
      />
      <SettingsFeature />
    </Page>
  );
}
