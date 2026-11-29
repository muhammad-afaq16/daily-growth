"use client";

import { useData } from "@/hooks/use-data";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { shiftDateKey } from "@/lib/dates";
import { getDayRecordsInRange } from "@/lib/db/days";
import { getActiveChecklist } from "@/lib/db/questions";
import { getReflection } from "@/lib/db/reflections";
import { getResponsesInRange } from "@/lib/db/responses";
import { getSettings } from "@/lib/db/settings";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AttentionCard, CategoriesCard, FocusCard } from "./insight-cards";
import { buildDashboard, getDashboardRange } from "./model";
import { TodayCard } from "./today-card";
import { WeekCard } from "./week-card";

export default function DashboardFeature() {
  const today = useLogicalToday();

  const model = useData(
    ["dashboard", today],
    async () => {
      const { weekStartsOn } = await getSettings();
      const range = getDashboardRange(today!, weekStartsOn);
      const [checklist, responses, dayRecords, reflectionToday, reflectionYesterday] =
        await Promise.all([
          getActiveChecklist(),
          getResponsesInRange(range),
          getDayRecordsInRange(range),
          getReflection(today!),
          getReflection(shiftDateKey(today!, -1)),
        ]);
      return buildDashboard({
        today: today!,
        weekStartsOn,
        categories: checklist.categories,
        activeQuestions: checklist.questions,
        responses,
        dayRecords,
        reflectionToday,
        reflectionYesterday,
      });
    },
    { enabled: today !== null }
  );

  if (!model) return <DashboardSkeleton />;

  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
      <TodayCard summary={model.today} className="lg:col-span-2" />
      <FocusCard focus={model.focus} reflectionWritten={model.reflectionWritten} />
      <WeekCard week={model.week} className="lg:col-span-2" />
      <AttentionCard items={model.attention} hasData={model.attentionHasData} />
      <CategoriesCard categories={model.categories} className="lg:col-span-3" />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3 lg:gap-6" aria-busy aria-label="Loading dashboard">
      {["lg:col-span-2 h-72", "h-72", "lg:col-span-2 h-80", "h-80", "lg:col-span-3 h-64"].map((cls) => (
        <Card key={cls} className={cls}>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-56" />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Skeleton className="h-9 w-28" />
            <Skeleton className="h-1.5 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
