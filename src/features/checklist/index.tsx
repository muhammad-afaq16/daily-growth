"use client";

import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { Question, DailyResponse } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

type Status = DailyResponse["status"];

const OPTIONS: { value: Status; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "na", label: "N/A" },
];

export default function ChecklistFeature() {
  // Read the date inside the query so it only runs in the browser.
  const data = useLiveQuery(async () => {
    const now = new Date();
    const today = format(now, "yyyy-MM-dd");
    const [categories, questions, responses] = await Promise.all([
      db.categories.orderBy("order").toArray(),
      db.questions.orderBy("order").toArray(),
      db.responses.where("date").equals(today).toArray(),
    ]);
    return { now, today, categories, questions, responses };
  }, []);

  if (!data) return null;

  const { now, today, categories, questions, responses } = data;
  const active = questions.filter((q) => q.active);
  const statusById = new Map(responses.map((r) => [r.questionId, r.status]));
  const answered = active.filter((q) => statusById.has(q.id)).length;
  const percent = active.length ? (answered / active.length) * 100 : 0;

  async function answer(q: Question, status: Status) {
    const category = categories.find((c) => c.id === q.categoryId);
    await db.responses.put({
      id: `${today}_${q.id}`,
      date: today,
      questionId: q.id,
      questionText: q.text,
      categoryId: q.categoryId,
      categoryName: category?.name ?? "",
      goodAnswer: q.goodAnswer,
      status,
    });
  }

  const groups = categories
    .filter((c) => !c.archived)
    .map((c) => ({ category: c, items: active.filter((q) => q.categoryId === c.id) }))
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
                            onClick={() => answer(q, o.value)}
                            className="h-8.5 w-15.5 text-xs font-semibold"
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
            Today, {format(now, "d MMMM")}
          </h2>
          <p className="text-4xl font-bold tracking-tight">
            {answered} / {active.length}
          </p>
          <Progress value={percent} />
          <p className="text-xs text-muted-foreground">
            Answers are saved automatically.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
