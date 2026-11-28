import { format } from "date-fns";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { parseDateKey } from "@/lib/dates";
import { formatPercent, toPercent } from "@/lib/scoring";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Stat } from "@/components/ui/stat";
import { cn } from "@/lib/utils";
import type { DashboardModel, WeekDay } from "./model";

const STATUS_TEXT: Record<WeekDay["status"], string> = {
  complete: "complete",
  partial: "not fully completed",
  empty: "no answers",
  upcoming: "upcoming",
};

/** Am I consistent? Daily scores Mon–Sun plus the average vs last week. */
export function WeekCard({ week, className }: { week: DashboardModel["week"]; className?: string }) {
  const start = parseDateKey(week.range.start);
  const end = parseDateKey(week.range.end);
  const rangeLabel =
    start.getMonth() === end.getMonth()
      ? `${format(start, "d")}–${format(end, "d MMMM")}`
      : `${format(start, "d MMM")} – ${format(end, "d MMM")}`;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>This week</CardTitle>
        <CardDescription>{rangeLabel}</CardDescription>
        {week.change !== null && (
          <CardAction>
            <ChangeBadge change={week.change} />
          </CardAction>
        )}
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Stat
            size="sm"
            label="Average score"
            value={formatPercent(week.average)}
            hint={
              week.average === null
                ? "No answers yet this week"
                : `Mean of daily scores${week.change !== null ? " · compared with the same days last week" : ""}`
            }
          />
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">{week.completeDays}</span> of{" "}
            {week.elapsedDays} {week.elapsedDays === 1 ? "day" : "days"} completed
          </p>
        </div>

        <ol className="grid grid-cols-7 gap-1.5 sm:gap-3" aria-label="Daily scores this week">
          {week.days.map((day) => (
            <DayBar key={day.date} day={day} />
          ))}
        </ol>

        <p className="type-caption text-muted-foreground">
          Bar height is the day&apos;s score. Faded bars are days not fully completed.
        </p>
      </CardContent>
    </Card>
  );
}

function DayBar({ day }: { day: WeekDay }) {
  const date = parseDateKey(day.date);
  const percent = toPercent(day.score);
  const answeredText =
    day.expected !== null ? `${day.answered} of ${day.expected} answered` : `${day.answered} answered`;
  const description =
    day.status === "upcoming"
      ? "upcoming"
      : `score ${percent === null ? "none" : `${percent}%`}, ${answeredText}, ${STATUS_TEXT[day.status]}`;

  return (
    <li className="flex flex-col items-center gap-1.5">
      <span className="sr-only">
        {format(date, "EEEE d MMMM")}
        {day.isToday ? " (today)" : ""}: {description}
      </span>
      <span aria-hidden className="type-caption text-muted-foreground tabular-nums">
        {percent === null ? "–" : percent}
      </span>
      <div
        aria-hidden
        className={cn(
          "flex h-24 w-full max-w-9 items-end overflow-hidden rounded-md",
          day.status === "upcoming" ? "border border-dashed" : "bg-muted/70",
          day.isToday && "ring-2 ring-ring/60 ring-offset-2 ring-offset-card"
        )}
      >
        {percent !== null && (
          <div
            className={cn(
              "w-full rounded-t-[4px] bg-chart-1",
              day.status !== "complete" && "opacity-45"
            )}
            style={{ height: `${Math.max(percent, 3)}%` }}
          />
        )}
      </div>
      <span
        aria-hidden
        className={cn("type-caption", day.isToday ? "font-semibold text-foreground" : "text-muted-foreground")}
      >
        {format(date, "EEE")}
      </span>
    </li>
  );
}

/** Improvement in success tone; declines stay neutral (no alarm, no guilt). */
export function ChangeBadge({ change, label = "vs last week" }: { change: number; label?: string }) {
  if (change === 0) {
    return (
      <Badge tone="neutral">
        <Minus aria-hidden /> No change <span className="sr-only">{label}</span>
      </Badge>
    );
  }
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <Badge tone={up ? "success" : "neutral"}>
      <Icon aria-hidden />
      {up ? "+" : "−"}
      {Math.abs(change)} pts <span className="sr-only">{label}</span>
    </Badge>
  );
}
