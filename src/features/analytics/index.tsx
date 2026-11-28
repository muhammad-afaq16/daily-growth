"use client";

import { useState } from "react";
import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import type { DailyResponse, DateKey } from "@/types";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { eachDateKey, getMonthRange, getWeekRange, parseDateKey } from "@/lib/dates";
import {
  averageOf,
  formatPercent,
  mostMissed,
  summarizeByCategory,
  summarizeDay,
  toPercent,
} from "@/lib/scoring";
import { getCategories } from "@/lib/db/categories";
import { getResponsesInRange } from "@/lib/db/responses";
import { getSettings } from "@/lib/db/settings";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type Range = "week" | "month";

const BAR_AREA = 200; // px, equals 100%

export default function AnalyticsFeature() {
  const today = useLogicalToday();
  return today ? <Analytics today={today} /> : null;
}

function Analytics({ today }: { today: DateKey }) {
  const [range, setRange] = useState<Range>("week");

  const data = useLiveQuery(async () => {
    const settings = await getSettings();
    const period =
      range === "week" ? getWeekRange(today, settings.weekStartsOn) : getMonthRange(today);
    // Up to today only; the rest of the period hasn't happened yet.
    const shown = { start: period.start, end: today };
    const [responses, categories] = await Promise.all([
      getResponsesInRange(shown),
      getCategories(),
    ]);
    return { shown, responses, categoryOrder: categories.map((c) => c.id) };
  }, [range, today]);

  if (!data) return null;

  const { shown, responses, categoryOrder } = data;
  const days = eachDateKey(shown);

  const byDate = new Map<DateKey, DailyResponse[]>();
  for (const r of responses) {
    byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  }

  // Score only needs the answers themselves, so the expected set isn't required.
  const scores = days.map((date) => summarizeDay(byDate.get(date) ?? [], null).score);
  const daily = days.map((date, i) => ({ date, score: toPercent(scores[i]) }));
  const average = averageOf(scores);
  const categories = summarizeByCategory(responses, categoryOrder).filter(
    (c) => c.score !== null
  );
  const needsAttention = mostMissed(responses, 5);

  const start = parseDateKey(shown.start);
  const end = parseDateKey(shown.end);
  const rangeLabel =
    shown.start === shown.end
      ? format(end, "d MMMM")
      : `${format(start, "d")}–${format(end, "d MMMM")}`;
  const dense = days.length > 10;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(["week", "month"] as const).map((r) => (
          <Button
            key={r}
            variant={range === r ? "default" : "outline"}
            aria-pressed={range === r}
            onClick={() => setRange(r)}
            size="sm"
            className="capitalize"
          >
            {r}
          </Button>
        ))}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardContent>
            <div className="mb-6 flex items-baseline justify-between">
              <h2 className="text-base font-semibold">Daily score</h2>
              <span className="text-xs text-muted-foreground">{rangeLabel}</span>
            </div>
            <div className={cn("flex items-end", dense ? "gap-1" : "gap-6")}>
              {daily.map((d) => (
                <div
                  key={d.date}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <span className={cn("text-sm", dense && "text-[10px]")}>
                    {d.score === null ? "–" : dense ? d.score : `${d.score}%`}
                  </span>
                  <div
                    className="flex w-full items-end"
                    style={{ height: BAR_AREA }}
                  >
                    <div
                      className="w-full rounded-lg bg-primary"
                      style={{ height: ((d.score ?? 0) / 100) * BAR_AREA }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {format(parseDateKey(d.date), dense ? "d" : "EEE")}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Average of daily scores</p>
            <p className="text-4xl font-bold tracking-tight">{formatPercent(average)}</p>
            <p className="text-xs text-muted-foreground">
              {range === "week" ? "This week so far" : "This month so far"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardContent className="space-y-4">
            <h2 className="text-base font-semibold">By category</h2>
            {categories.length === 0 && (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            )}
            {categories.map((c) => (
              <div key={c.categoryId} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span>{c.categoryName}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatPercent(c.score)}
                  </span>
                </div>
                <Progress value={toPercent(c.score) ?? 0} aria-label={`${c.categoryName} score`} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2">
            <h2 className="text-base font-semibold">Needs attention</h2>
            {needsAttention.length === 0 && (
              <p className="text-sm text-muted-foreground">Nothing missed.</p>
            )}
            {needsAttention.map((m) => (
              <div key={m.questionId} className="flex justify-between gap-3 text-sm">
                <span>{m.questionText}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  missed {m.count} {m.count === 1 ? "day" : "days"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
