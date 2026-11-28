"use client";

import { useState } from "react";
import {
  eachDayOfInterval,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { DailyResponse } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type Range = "week" | "month";

const BAR_AREA = 200; // px, equals 100%

function pct(part: number, total: number) {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

const isScored = (r: DailyResponse) => r.status !== "na";
const isGood = (r: DailyResponse) => r.status === r.goodAnswer;

export default function AnalyticsFeature() {
  const [range, setRange] = useState<Range>("week");

  // Read the date inside the query so it only runs in the browser.
  const data = useLiveQuery(async () => {
    const now = new Date();
    const start =
      range === "week"
        ? startOfWeek(now, { weekStartsOn: 1 })
        : startOfMonth(now);
    const startKey = format(start, "yyyy-MM-dd");
    const endKey = format(now, "yyyy-MM-dd");
    const responses = await db.responses
      .where("date")
      .between(startKey, endKey, true, true)
      .toArray();
    return { start, now, responses };
  }, [range]);

  if (!data) return null;

  const { start, now, responses } = data;
  const days = eachDayOfInterval({ start, end: now });

  const byDate = new Map<string, DailyResponse[]>();
  for (const r of responses) {
    byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  }

  const daily = days.map((d) => {
    const rs = (byDate.get(format(d, "yyyy-MM-dd")) ?? []).filter(isScored);
    return {
      date: d,
      score: rs.length ? pct(rs.filter(isGood).length, rs.length) : null,
    };
  });
  const recorded = daily.filter((d) => d.score !== null);
  const average = recorded.length
    ? Math.round(
        recorded.reduce((sum, d) => sum + (d.score ?? 0), 0) / recorded.length
      )
    : 0;

  const categories = new Map<string, { name: string; good: number; total: number }>();
  const missed = new Map<string, { text: string; days: number }>();
  for (const r of responses.filter(isScored)) {
    const c = categories.get(r.categoryId) ?? {
      name: r.categoryName,
      good: 0,
      total: 0,
    };
    c.total += 1;
    if (isGood(r)) c.good += 1;
    categories.set(r.categoryId, c);

    if (!isGood(r)) {
      const m = missed.get(r.questionId) ?? { text: r.questionText, days: 0 };
      m.days += 1;
      missed.set(r.questionId, m);
    }
  }
  const needsAttention = [...missed.values()]
    .sort((a, b) => b.days - a.days)
    .slice(0, 5);

  const rangeLabel =
    format(start, "d") === format(now, "d")
      ? format(now, "d MMMM")
      : `${format(start, "d")}–${format(now, "d MMMM")}`;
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
            className="h-8.5 px-4 text-xs font-semibold capitalize"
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
                  key={d.date.toISOString()}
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
                    {dense ? format(d.date, "d") : format(d.date, "EEE")}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Average of daily scores</p>
            <p className="text-4xl font-bold tracking-tight">{average}%</p>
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
            {categories.size === 0 && (
              <p className="text-sm text-muted-foreground">No data yet.</p>
            )}
            {[...categories.entries()].map(([id, c]) => (
              <div key={id} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span>{c.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {pct(c.good, c.total)}%
                  </span>
                </div>
                <Progress value={pct(c.good, c.total)} />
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
              <div key={m.text} className="flex justify-between gap-3 text-sm">
                <span>{m.text}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  missed {m.days} {m.days === 1 ? "day" : "days"}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
