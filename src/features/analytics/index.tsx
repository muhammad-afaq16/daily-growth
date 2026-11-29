"use client";

import { useState } from "react";
import Link from "next/link";
import { ChartNoAxesCombined } from "lucide-react";
import { useData } from "@/hooks/use-data";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { hasReflectionContent } from "@/lib/reflection-fields";
import { getCategories } from "@/lib/db/categories";
import { getDayRecordsInRange } from "@/lib/db/days";
import { getFirstRecordedDate } from "@/lib/db/history";
import { getActiveChecklist } from "@/lib/db/questions";
import { getReflectionsInRange } from "@/lib/db/reflections";
import { getResponsesInRange } from "@/lib/db/responses";
import { getSettings } from "@/lib/db/settings";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { buildAnalytics, getPeriod, getQueryRange, type PeriodKind } from "./model";
import {
  BreakdownCard,
  CategoriesCard,
  CategoryTrendsCard,
  HeadlineStats,
  PeriodControls,
  TrendCard,
  WeaknessesCard,
  WeekdayCard,
} from "./sections";

export default function AnalyticsFeature() {
  const today = useLogicalToday();
  const [kind, setKind] = useState<PeriodKind>("week");
  const [offset, setOffset] = useState(0);

  // The previous period stays on screen while the next one loads.
  const data = useData(
    ["analytics", today, kind, offset],
    async () => {
      const [settings, firstRecordedDate, checklist, categories] = await Promise.all([
        getSettings(),
        getFirstRecordedDate(),
        getActiveChecklist(),
        getCategories(),
      ]);
      const period = getPeriod(kind, offset, today!, settings.weekStartsOn, firstRecordedDate);
      const queryRange = getQueryRange(period);
      const [responses, dayRecords, reflections] = await Promise.all([
        getResponsesInRange(queryRange),
        getDayRecordsInRange(queryRange),
        getReflectionsInRange(period.range),
      ]);
      return {
        period,
        firstRecordedDate,
        model: buildAnalytics({
          period,
          today: today!,
          weekStartsOn: settings.weekStartsOn,
          firstRecordedDate,
          activeQuestionIds: checklist.questions.map((q) => q.id),
          categoryOrder: categories.map((c) => c.id),
          responses,
          dayRecords,
          reflectionDates: reflections.filter(hasReflectionContent).map((r) => r.date),
        }),
      };
    },
    { enabled: today !== null, keepPrevious: true }
  );

  if (!data) return <AnalyticsSkeleton />;

  if (data.firstRecordedDate === null) {
    return (
      <Card>
        <EmptyState
          icon={ChartNoAxesCombined}
          title="Your insights will appear here"
          description="After a few nights of answering your checklist, you'll see trends, your strongest areas and recurring patterns — all calculated from what you actually recorded."
          action={
            <Link href="/daily-checklist" className={buttonVariants({ size: "sm" })}>
              Start tonight&apos;s checklist
            </Link>
          }
        />
      </Card>
    );
  }

  const { period, model } = data;
  return (
    <div className="flex flex-col gap-4 lg:gap-6">
      <PeriodControls
        period={period}
        onKindChange={(next) => {
          setKind(next);
          setOffset(0);
        }}
        onStep={(delta) => setOffset((o) => Math.max(0, o + delta))}
      />
      <HeadlineStats model={model} period={period} />
      <div className="grid items-start gap-4 lg:grid-cols-3 lg:gap-6">
        <TrendCard model={model} range={period.range} />
        <BreakdownCard breakdown={model.breakdown} />
        <CategoriesCard categories={model.categories} period={period} />
        <WeaknessesCard weaknesses={model.weaknesses} />
        {model.categoryTrends && model.categoryTrends.length > 0 && (
          <CategoryTrendsCard series={model.categoryTrends} />
        )}
        {model.weekdays && <WeekdayCard weekdays={model.weekdays} />}
      </div>
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <div className="flex flex-col gap-4 lg:gap-6" aria-busy aria-label="Loading analytics">
      <Skeleton className="h-10 w-full max-w-md" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
