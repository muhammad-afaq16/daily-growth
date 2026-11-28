"use client";

import Link from "next/link";
import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import type { DateKey } from "@/types";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { parseDateKey } from "@/lib/dates";
import { formatPercent, summarizeByCategory, summarizeDay, toPercent } from "@/lib/scoring";
import { getActiveChecklist } from "@/lib/db/questions";
import { getResponsesForDate } from "@/lib/db/responses";
import { getReflection, hasReflectionContent } from "@/lib/db/reflections";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export default function DashboardFeature() {
  const today = useLogicalToday();
  return today ? <Dashboard date={today} /> : null;
}

function Dashboard({ date }: { date: DateKey }) {
  const data = useLiveQuery(async () => {
    const [checklist, responses, reflection] = await Promise.all([
      getActiveChecklist(),
      getResponsesForDate(date),
      getReflection(date),
    ]);
    return { ...checklist, responses, reflection };
  }, [date]);

  if (!data) return null;

  const { categories, questions, responses, reflection } = data;
  const activeIds = new Set(questions.map((q) => q.id));
  const summary = summarizeDay(responses, [...activeIds]);
  const remaining = summary.unanswered ?? 0;
  const hasReflection = hasReflectionContent(reflection);

  // Only today's active questions, in category order; every active category shown.
  const performance = new Map(
    summarizeByCategory(
      responses.filter((r) => activeIds.has(r.questionId)),
      categories.map((c) => c.id)
    ).map((p) => [p.categoryId, p])
  );
  const categoryStats = categories
    .filter((c) => questions.some((q) => q.categoryId === c.id))
    .map((c) => {
      const p = performance.get(c.id);
      return {
        id: c.id,
        name: c.name,
        good: p?.good ?? 0,
        scored: (p?.good ?? 0) + (p?.bad ?? 0),
        score: p?.score ?? null,
      };
    });

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {format(parseDateKey(date), "EEEE, d MMMM")}
      </p>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Today&apos;s score</p>
            <p className="text-4xl font-bold tracking-tight">
              {formatPercent(summary.score)}
            </p>
            <Progress value={toPercent(summary.score) ?? 0} aria-label="Today's score" />
            <p className="text-xs text-muted-foreground">
              {summary.good} good answers out of {summary.good + summary.bad} scored
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Answered</p>
            <p className="text-4xl font-bold tracking-tight">
              {summary.answered} / {summary.expected ?? 0}
            </p>
            <Progress value={toPercent(summary.completion) ?? 0} aria-label="Checklist completion" />
            <p className="text-xs text-muted-foreground">
              {summary.na} N/A · {remaining} left
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Journal</p>
            <p className="text-4xl font-bold tracking-tight">
              {hasReflection ? "Done" : "Not yet"}
            </p>
            <p className="text-xs text-muted-foreground">
              {hasReflection ? "Reflection saved for today" : "Reflect on your day"}
            </p>
            {!hasReflection && (
              <Link
                href="/reflection"
                className={cn(buttonVariants({ variant: "outline" }), "w-full")}
              >
                Write reflection
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-base font-semibold">Categories</h2>
            {categoryStats.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No categories yet.
              </p>
            )}
            {categoryStats.map((c) => (
              <div key={c.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span>{c.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {c.good}/{c.scored}
                  </span>
                </div>
                <Progress value={toPercent(c.score) ?? 0} aria-label={`${c.name} score`} />
              </div>
            ))}
          </CardContent>
        </Card>

        {remaining > 0 && (
          <Card>
            <CardContent className="space-y-3">
              <h2 className="text-base font-semibold">
                Finish today&apos;s checklist
              </h2>
              <p className="text-xs text-muted-foreground">
                {remaining} question{remaining === 1 ? " is" : "s are"} still
                unanswered.
              </p>
              <Link
                href="/daily-checklist"
                className={cn(buttonVariants(), "w-full")}
              >
                Continue checklist
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
