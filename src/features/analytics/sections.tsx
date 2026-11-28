"use client";

import { format } from "date-fns";
import { Check, ChevronLeft, ChevronRight, Circle, Minus, TrendingDown, TrendingUp, X } from "lucide-react";
import type { DateRange } from "@/lib/dates";
import { parseDateKey } from "@/lib/dates";
import { formatPercent, ratio, toPercent } from "@/lib/scoring";
import { DataTable } from "@/components/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChangeBadge } from "@/components/ui/change-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Stat } from "@/components/ui/stat";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { CategorySparkline, TrendChart, WeekdayChart } from "./charts";
import type { AnalyticsModel, CategoryComparison, Period, PeriodKind } from "./model";

const PERIOD_KINDS: readonly PeriodKind[] = ["week", "month", "90d", "all"];
const KIND_LABEL: Record<PeriodKind, string> = {
  week: "Week",
  month: "Month",
  "90d": "90 days",
  all: "All time",
};
export const PREVIOUS_LABEL: Record<PeriodKind, string> = {
  week: "vs previous week",
  month: "vs previous month",
  "90d": "vs previous 90 days",
  all: "",
};

export function periodLabel(period: Period): string {
  const start = parseDateKey(period.range.start);
  const end = parseDateKey(period.range.end);
  if (period.kind === "90d") return "Last 90 days";
  if (period.kind === "all") return `Since ${format(start, "d MMM yyyy")}`;
  if (period.kind === "month") return `${format(start, "MMMM yyyy")}${period.offset === 0 ? " · so far" : ""}`;
  return start.getMonth() === end.getMonth()
    ? `${format(start, "d")}–${format(end, "d MMM yyyy")}`
    : `${format(start, "d MMM")} – ${format(end, "d MMM yyyy")}`;
}

// ---- Period controls --------------------------------------------------------

export function PeriodControls({
  period,
  onKindChange,
  onStep,
}: {
  period: Period;
  onKindChange: (kind: PeriodKind) => void;
  onStep: (delta: 1 | -1) => void;
}) {
  const stepped = period.kind === "week" || period.kind === "month";
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div role="group" aria-label="Period" className="inline-flex w-full rounded-lg bg-muted p-1 sm:w-auto">
        {PERIOD_KINDS.map((kind) => (
          <Button
            key={kind}
            size="sm"
            variant={period.kind === kind ? "outline" : "ghost"}
            aria-pressed={period.kind === kind}
            onClick={() => onKindChange(kind)}
            className={cn("flex-1 sm:flex-none", period.kind === kind && "shadow-xs")}
          >
            {KIND_LABEL[kind]}
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        {stepped && (
          <Tooltip content={`Previous ${period.kind}`}>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Previous ${period.kind}`}
              disabled={!period.canGoBack}
              onClick={() => onStep(1)}
            >
              <ChevronLeft />
            </Button>
          </Tooltip>
        )}
        <p className="min-w-0 px-1 font-semibold" aria-live="polite">
          {periodLabel(period)}
        </p>
        {stepped && (
          <Tooltip content={`Next ${period.kind}`}>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Next ${period.kind}`}
              disabled={!period.canGoForward}
              onClick={() => onStep(-1)}
            >
              <ChevronRight />
            </Button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

// ---- Headline figures --------------------------------------------------------

export function HeadlineStats({ model, period }: { model: AnalyticsModel; period: Period }) {
  const h = model.headline;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Card size="sm">
        <CardContent className="flex flex-col gap-2">
          <Stat
            label="Average score"
            value={formatPercent(h.averageScore)}
            hint={h.daysWithScore ? `Mean of ${h.daysWithScore} day${h.daysWithScore === 1 ? "" : "s"} with Yes/No answers` : "No Yes/No answers yet"}
          />
          {h.scoreChange !== null && <ChangeBadge change={h.scoreChange} label={PREVIOUS_LABEL[period.kind]} />}
        </CardContent>
      </Card>
      <Card size="sm">
        <CardContent>
          <Stat
            label="Completion"
            value={formatPercent(h.completion)}
            hint={h.expected ? `${h.answered} of ${h.expected} answered on days you started` : "No days started yet"}
          />
        </CardContent>
      </Card>
      <Card size="sm">
        <CardContent>
          <Stat
            label="Complete days"
            value={`${h.completeDays} / ${h.trackedDays}`}
            hint={h.trackedDays ? `${toPercent(ratio(h.completeDays, h.trackedDays))}% of tracked days` : "Nothing tracked in this period"}
          />
        </CardContent>
      </Card>
      <Card size="sm">
        <CardContent>
          <Stat
            label="Reflections"
            value={`${h.reflectionDays} / ${h.trackedDays}`}
            hint="Days with a written reflection"
          />
        </CardContent>
      </Card>
    </div>
  );
}

// ---- Answer breakdown ---------------------------------------------------------

const SEGMENTS = [
  { key: "good", label: "Good", icon: Check, bar: "bg-success", ink: "text-success" },
  { key: "missed", label: "Missed", icon: X, bar: "bg-warning", ink: "text-warning" },
  { key: "na", label: "N/A", icon: Minus, bar: "bg-muted-foreground/45", ink: "text-muted-foreground" },
  { key: "unanswered", label: "Unanswered", icon: Circle, bar: "bg-muted ring-1 ring-border ring-inset", ink: "text-muted-foreground" },
] as const;

export function BreakdownCard({ breakdown }: { breakdown: AnalyticsModel["breakdown"] }) {
  const total = breakdown.good + breakdown.missed + breakdown.na + breakdown.unanswered;
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Answer breakdown</CardTitle>
        <CardDescription>
          {total ? `All ${total} expected answers on days you started` : "No answers in this period"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {total > 0 && (
          <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {SEGMENTS.map((s) =>
              breakdown[s.key] > 0 ? (
                <div key={s.key} className={s.bar} style={{ flexGrow: breakdown[s.key] }} />
              ) : null
            )}
          </div>
        )}
        <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
          {SEGMENTS.map((s) => (
            <li key={s.key} className="flex items-start gap-2">
              <s.icon className={cn("mt-0.5 size-4 shrink-0", s.ink)} aria-hidden />
              <div className="flex flex-col">
                <span className="font-medium tabular-nums">{breakdown[s.key]}</span>
                <span className="type-caption text-muted-foreground">
                  {s.label}
                  {total > 0 && ` · ${toPercent(ratio(breakdown[s.key], total))}%`}
                </span>
              </div>
            </li>
          ))}
        </ul>
        <p className="type-caption text-muted-foreground">
          N/A and unanswered never count as failures in your score.
        </p>
      </CardContent>
    </Card>
  );
}

// ---- Trend --------------------------------------------------------------------

export function TrendCard({ model, range }: { model: AnalyticsModel; range: DateRange }) {
  const weekly = model.trend[0]?.unit === "week";
  const hasData = model.trend.some((p) => p.score !== null);
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle as="h2">{weekly ? "Weekly score" : "Daily score"}</CardTitle>
        <CardDescription>
          {weekly ? "Average of daily scores each week" : "Good ÷ Yes/No answers each day"} · faded bars are
          not fully completed · dashed line is the period average
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {hasData ? (
          <figure aria-label={`${weekly ? "Weekly" : "Daily"} score from ${range.start} to ${range.end}`}>
            <TrendChart points={model.trend} average={model.headline.averageScore} />
          </figure>
        ) : (
          <EmptyState size="sm" title="No scores in this period" description="Answer Yes or No on the checklist and your trend appears here." />
        )}
        {hasData && (
          <DataTable
            caption="Score per period"
            columns={[weekly ? "Week of" : "Day", "Score", "Answered", "Status"]}
            rows={model.trend.map((p) => [
              format(parseDateKey(p.key), weekly ? "d MMM yyyy" : "EEE d MMM"),
              formatPercent(p.score),
              p.expected !== null ? `${p.answered} / ${p.expected}` : p.answered,
              p.status === "complete" ? "Complete" : p.status === "partial" ? "Partial" : p.status === "none" ? "No answers" : "Not tracked",
            ])}
          />
        )}
      </CardContent>
    </Card>
  );
}

// ---- Categories -------------------------------------------------------------------

export function CategoriesCard({ categories, period }: { categories: CategoryComparison[]; period: Period }) {
  const hasPrevious = period.previous !== null && categories.some((c) => c.previousScore !== null);
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle as="h2">Categories</CardTitle>
        <CardDescription>Good ÷ Yes/No answers in each area, pooled over the period</CardDescription>
        {hasPrevious && (
          <CardAction>
            <ul className="flex flex-col items-end gap-1 type-caption text-muted-foreground" aria-label="Legend">
              <li className="flex items-center gap-1.5">
                <span className="h-2 w-4 rounded-sm bg-chart-1" aria-hidden /> This period
              </li>
              <li className="flex items-center gap-1.5">
                <span className="h-1 w-4 rounded-sm bg-muted-foreground/40" aria-hidden /> Previous
              </li>
            </ul>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {categories.length === 0 ? (
          <EmptyState size="sm" title="No category data yet" description="Category scores appear once you answer Yes or No." />
        ) : (
          <>
            <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
              {categories.map((c) => (
                <li key={c.categoryId} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium">{c.name}</span>
                      {c.highlight === "strongest" && <Badge tone="success">Strongest</Badge>}
                      {c.highlight === "weakest" && <Badge tone="warning">Needs focus</Badge>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      {c.change !== null && c.change !== 0 && <Delta change={c.change} />}
                      <span className="w-10 text-right font-semibold tabular-nums">{formatPercent(c.score)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1" aria-hidden>
                    <div className="h-2 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-chart-1" style={{ width: `${toPercent(c.score) ?? 0}%` }} />
                    </div>
                    {hasPrevious && (
                      <div className="h-1 rounded-full bg-muted">
                        <div className="h-full rounded-full bg-muted-foreground/40" style={{ width: `${toPercent(c.previousScore) ?? 0}%` }} />
                      </div>
                    )}
                  </div>
                  <p className="type-caption text-muted-foreground">
                    {c.scored ? `${c.good} good of ${c.scored}` : "No Yes/No answers this period"}
                    {hasPrevious && ` · previous ${formatPercent(c.previousScore)}`}
                  </p>
                </li>
              ))}
            </ul>
            <DataTable
              caption="Category scores"
              columns={["Category", "Score", "Previous", "Change"]}
              rows={categories.map((c) => [
                c.name,
                formatPercent(c.score),
                formatPercent(c.previousScore),
                c.change === null ? "—" : `${c.change > 0 ? "+" : ""}${c.change} pts`,
              ])}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

function Delta({ change }: { change: number }) {
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("flex items-center gap-1 type-caption", up ? "text-success" : "text-muted-foreground")}>
      <Icon className="size-3.5" aria-hidden />
      <span className="tabular-nums">
        {up ? "+" : "−"}
        {Math.abs(change)}
      </span>
      <span className="sr-only">points vs previous period</span>
    </span>
  );
}

// ---- Recurring weaknesses ------------------------------------------------------------

export function WeaknessesCard({ weaknesses }: { weaknesses: AnalyticsModel["weaknesses"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">Recurring weaknesses</CardTitle>
        <CardDescription>Missed at least twice in this period</CardDescription>
      </CardHeader>
      <CardContent>
        {weaknesses.length === 0 ? (
          <EmptyState size="sm" title="No repeated misses" description="Nothing slipped more than once in this period." />
        ) : (
          <ol className="flex flex-col divide-y">
            {weaknesses.map((w) => (
              <li key={w.questionId} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
                <p className="font-medium">{w.questionText}</p>
                <div className="flex items-center gap-3">
                  <div className="h-1.5 flex-1 rounded-full bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-warning" style={{ width: `${toPercent(ratio(w.count, w.scored)) ?? 0}%` }} />
                  </div>
                  <span className="shrink-0 type-caption text-muted-foreground tabular-nums">
                    Missed {w.count} of {w.scored}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

// ---- Weekday pattern & category trends --------------------------------------------------------

export function WeekdayCard({ weekdays }: { weekdays: NonNullable<AnalyticsModel["weekdays"]> }) {
  const extremes = weekdays.filter((w) => w.score !== null);
  const best = extremes.length ? extremes.reduce((a, b) => ((b.score ?? 0) > (a.score ?? 0) ? b : a)) : null;
  const worst = extremes.length ? extremes.reduce((a, b) => ((b.score ?? 1) < (a.score ?? 1) ? b : a)) : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h2">By weekday</CardTitle>
        <CardDescription>
          {best && worst && best !== worst
            ? `Strongest on ${format(parseDateKey(best.date), "EEEE")}s, hardest on ${format(parseDateKey(worst.date), "EEEE")}s`
            : "Average score for each day of the week"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <figure aria-label="Average score by weekday">
          <WeekdayChart weekdays={weekdays} />
        </figure>
        <DataTable
          caption="Average score by weekday"
          columns={["Weekday", "Average score", "Days"]}
          rows={weekdays.map((w) => [format(parseDateKey(w.date), "EEEE"), formatPercent(w.score), w.days])}
        />
      </CardContent>
    </Card>
  );
}

export function CategoryTrendsCard({ series }: { series: NonNullable<AnalyticsModel["categoryTrends"]> }) {
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle as="h2">Category trends</CardTitle>
        <CardDescription>Weekly score in each area (0–100%) · gaps are weeks without answers</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          {series.map((s) => {
            const scored = s.points.filter((p) => p.score !== null);
            const latest = scored.at(-1)?.score ?? null;
            const first = scored[0]?.score ?? null;
            return (
              <li key={s.categoryId} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate type-label">{s.name}</span>
                  <span className="shrink-0 type-caption text-muted-foreground tabular-nums">
                    {formatPercent(first)} → {formatPercent(latest)}
                  </span>
                </div>
                <figure aria-label={`${s.name} weekly score, from ${formatPercent(first)} to ${formatPercent(latest)}`}>
                  <CategorySparkline series={s} />
                </figure>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
