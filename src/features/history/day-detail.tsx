"use client";

import Link from "next/link";
import { format } from "date-fns";
import { BookOpen, Check, CircleDashed, ListChecks, Minus, PenLine, X } from "lucide-react";
import type { DateKey } from "@/types";
import { parseDateKey } from "@/lib/dates";
import { formatPercent, toPercent } from "@/lib/scoring";
import { REFLECTION_PROMPTS } from "@/lib/reflection-prompts";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Stat } from "@/components/ui/stat";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { AnswerTone, DayDetail as DayDetailModel, HistoryDayStatus } from "./model";

const TONE: Record<AnswerTone, { icon: typeof Check; className: string; label: (status: string | null) => string }> = {
  good: { icon: Check, className: "text-success", label: (s) => (s === "yes" ? "Yes" : "No") },
  missed: { icon: X, className: "text-warning", label: (s) => (s === "yes" ? "Yes" : "No") },
  na: { icon: Minus, className: "text-muted-foreground", label: () => "N/A" },
  unanswered: { icon: CircleDashed, className: "text-muted-foreground", label: () => "Not answered" },
};

export type DetailTab = "checklist" | "reflection";

function editHref(path: string, date: DateKey, today: DateKey) {
  return date === today ? path : `${path}?date=${date}`;
}

export function DayDetail({
  detail,
  status,
  today,
  tab,
  onTabChange,
}: {
  detail: DayDetailModel;
  status: HistoryDayStatus;
  today: DateKey;
  tab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
}) {
  const { date, summary, groups, reflection } = detail;
  const isToday = date === today;
  const hasAnswers = summary.answered > 0;
  const checklistHref = editHref("/daily-checklist", date, today);
  const reflectionHref = editHref("/reflection", date, today);

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2" className="flex flex-wrap items-center gap-2">
          {format(parseDateKey(date), "EEEE, d MMMM")}
          <StatusBadge status={status} />
        </CardTitle>
        <CardDescription>{isToday ? "Today" : format(parseDateKey(date), "yyyy")}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        {!hasAnswers && !reflection ? (
          <EmptyState
            size="sm"
            icon={ListChecks}
            title="Nothing recorded on this day"
            description={
              status === "before-start"
                ? "This is before you started tracking. You can still fill it in if you remember."
                : "No checklist answers or reflection were saved. You can fill them in now."
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Stat
                size="sm"
                label="Answered"
                value={summary.expected !== null ? `${summary.answered} / ${summary.expected}` : summary.answered}
                hint={
                  summary.expected !== null
                    ? `${toPercent(summary.completion) ?? 0}% complete`
                    : "Expected questions unknown for this day"
                }
              />
              <Stat
                size="sm"
                label="Score"
                value={formatPercent(summary.score)}
                hint={`${summary.good} good · ${summary.bad} missed · ${summary.na} N/A`}
              />
            </div>

            <Tabs value={tab} onValueChange={(value) => onTabChange(value === "reflection" ? "reflection" : "checklist")}>
              <TabsList className="w-full">
                <TabsTrigger value="checklist">
                  Checklist{hasAnswers && <span className="text-muted-foreground tabular-nums">{summary.answered}</span>}
                </TabsTrigger>
                <TabsTrigger value="reflection">Reflection</TabsTrigger>
              </TabsList>

              <TabsContent value="checklist" className="pt-3">
                {groups.length === 0 ? (
                  <EmptyState size="sm" title="No checklist answers" description="Only a reflection was saved on this day." />
                ) : (
                  <div className="flex flex-col gap-5">
                    {groups.map((group) => (
                      <section key={group.categoryId} className="flex flex-col gap-1">
                        <h3 className="type-overline text-muted-foreground">{group.name}</h3>
                        <ul className="divide-y">
                          {group.items.map((item) => {
                            const tone = TONE[item.tone];
                            const Icon = tone.icon;
                            return (
                              <li key={item.questionId} className="flex items-start gap-3 py-2.5">
                                <Icon className={cn("mt-0.5 size-4 shrink-0", tone.className)} aria-hidden />
                                <span className={cn("flex-1", item.tone === "unanswered" && "text-muted-foreground")}>
                                  {item.text}
                                </span>
                                <span className={cn("shrink-0 type-caption font-medium", tone.className)}>
                                  {tone.label(item.status)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="reflection" className="pt-3">
                {reflection ? (
                  <dl className="flex flex-col gap-4">
                    {REFLECTION_PROMPTS.filter((p) => reflection[p.key].trim()).map((p) => (
                      <div key={p.key} className="flex flex-col gap-1">
                        <dt className="type-label">{p.title}</dt>
                        <dd className="whitespace-pre-wrap text-muted-foreground">{reflection[p.key]}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <EmptyState
                    size="sm"
                    icon={BookOpen}
                    title="No reflection for this day"
                    description="You can still write one."
                  />
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </CardContent>

      <CardFooter className="flex-wrap justify-end">
        <Link href={checklistHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
          <PenLine aria-hidden />
          {hasAnswers ? "Edit checklist" : "Fill in checklist"}
        </Link>
        <Link href={reflectionHref} className={buttonVariants({ variant: "outline", size: "sm" })}>
          <BookOpen aria-hidden />
          {reflection ? "Edit reflection" : "Write reflection"}
        </Link>
      </CardFooter>
    </Card>
  );
}

function StatusBadge({ status }: { status: HistoryDayStatus }) {
  if (status === "complete")
    return (
      <Badge tone="success">
        <Check aria-hidden /> Complete
      </Badge>
    );
  if (status === "partial") return <Badge tone="primary">Partly answered</Badge>;
  if (status === "none") return <Badge tone="outline">No record</Badge>;
  return null;
}
