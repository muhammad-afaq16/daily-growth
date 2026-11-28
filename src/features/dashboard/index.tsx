"use client";

import Link from "next/link";
import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

function pct(part: number, total: number) {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

export default function DashboardFeature() {
  const data = useLiveQuery(async () => {
    const now = new Date();
    const today = format(now, "yyyy-MM-dd");
    const [categories, questions, responses, journal] = await Promise.all([
      db.categories.orderBy("order").toArray(),
      db.questions.orderBy("order").toArray(),
      db.responses.where("date").equals(today).toArray(),
      db.journals.where("date").equals(today).first(),
    ]);
    return { now, categories, questions, responses, journal };
  }, []);

  if (!data) return null;

  const { now, categories, questions, responses, journal } = data;
  const activeQuestions = questions.filter((q) => q.active);
  const total = activeQuestions.length;

  const scored = responses.filter((r) => r.status !== "na");
  const good = scored.filter((r) => r.status === r.goodAnswer);
  const naCount = responses.length - scored.length;
  const remaining = Math.max(total - responses.length, 0);
  const score = pct(good.length, scored.length);

  const categoryStats = categories
    .filter((c) => !c.archived)
    .map((c) => {
      const rs = scored.filter((r) => r.categoryId === c.id);
      const g = rs.filter((r) => r.status === r.goodAnswer).length;
      return { id: c.id, name: c.name, good: g, scored: rs.length };
    });

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {format(now, "EEEE, d MMMM")}
      </p>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Today&apos;s score</p>
            <p className="text-4xl font-bold tracking-tight">{score}%</p>
            <Progress value={score} />
            <p className="text-xs text-muted-foreground">
              {good.length} good answers out of {scored.length} scored
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Answered</p>
            <p className="text-4xl font-bold tracking-tight">
              {responses.length} / {total}
            </p>
            <Progress value={pct(responses.length, total)} />
            <p className="text-xs text-muted-foreground">
              {naCount} N/A · {remaining} left
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Journal</p>
            <p className="text-4xl font-bold tracking-tight">
              {journal ? "Done" : "Not yet"}
            </p>
            <p className="text-xs text-muted-foreground">
              {journal ? "Reflection saved for today" : "Reflect on your day"}
            </p>
            {!journal && (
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
                <Progress value={pct(c.good, c.scored)} />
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
