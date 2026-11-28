import { Suspense } from "react";
import type { Metadata } from "next";
import ReflectionFeature, { ReflectionSkeleton } from "@/features/reflection";
import { Page, PageHeader } from "@/components/layout/page";

export const metadata: Metadata = { title: "Reflection" };

export default function ReflectionPage() {
  return (
    <Page width="reading">
      <PageHeader
        title="Reflection"
        description="A quiet look back at your day. Every question is optional — write as much or as little as you need."
      />
      {/* The feature reads ?date=, so it renders on the client inside Suspense. */}
      <Suspense fallback={<ReflectionSkeleton />}>
        <ReflectionFeature />
      </Suspense>
    </Page>
  );
}
