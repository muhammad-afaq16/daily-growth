"use client";

import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import type { AnswerStatus, DateKey } from "@/types";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { parseDateKey } from "@/lib/dates";
import { summarizeDay } from "@/lib/scoring";
import { getActiveChecklist } from "@/lib/db/questions";
import { getResponsesForDate, recordAnswer } from "@/lib/db/responses";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

const OPTIONS: { value: AnswerStatus; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "na", label: "N/A" },
];

export default function ChecklistFeature() {
  const today = useLogicalToday();
  return today ? <Checklist date={today} /> : null;
}

function Checklist({ date }: { date: DateKey }) {
  const data = useLiveQuery(async () => {
    const [checklist, responses] = await Promise.all([
      getActiveChecklist(),
      getResponsesForDate(date),
    ]);
    return { ...checklist, responses };
  }, [date]);

  if (!data) return null;

  const { categories, questions, responses } = data;
  const statusById = new Map(responses.map((r) => [r.questionId, r.status]));
  const summary = summarizeDay(responses, questions.map((q) => q.id));
  const percent = (summary.completion ?? 0) * 100;

  function answer(questionId: string, status: AnswerStatus) {
    recordAnswer(date, questionId, status).catch((error: unknown) => {
      console.error("Failed to save answer", error);
    });
  }

  const groups = categories
    .map((c) => ({ category: c, items: questions.filter((q) => q.categoryId === c.id) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_300px]">
      <div className="space-y-5">
        {groups.length === 0 && (
          <p className="text-sm text-muted-foreground">No questions yet.</p>
        )}
        {groups.map(({ category, items }) => (
          <Card key={category.id}>
            <CardContent>
              <h2 className="mb-2 text-base font-semibold">{category.name}</h2>
              <ul className="divide-y border-t">
                {items.map((q) => {
                  const current = statusById.get(q.id);
                  return (
                    <li
                      key={q.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2"
                    >
                      <span className="text-sm">{q.text}</span>
                      <div className="flex gap-2">
                        {OPTIONS.map((o) => (
                          <Button
                            key={o.value}
                            variant={current === o.value ? "default" : "outline"}
                            aria-pressed={current === o.value}
                            onClick={() => answer(q.id, o.value)}
                            size="sm"
                            className="w-16"
                          >
                            {o.label}
                          </Button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="lg:sticky lg:top-4">
        <CardContent className="space-y-3">
          <h2 className="text-base font-semibold">
            Today, {format(parseDateKey(date), "d MMMM")}
          </h2>
          <p className="text-4xl font-bold tracking-tight">
            {summary.answered} / {summary.expected ?? 0}
          </p>
          <Progress value={percent} aria-label="Checklist completion" />
          <p className="text-xs text-muted-foreground">
            Answers are saved automatically.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
