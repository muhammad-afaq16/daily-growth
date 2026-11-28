"use client";

import { format } from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { parseDateKey } from "@/lib/dates";
import { toPercent } from "@/lib/scoring";
import type { CategoryTrendSeries, DayPointStatus, TrendPoint, WeekdayScore } from "./model";

/*
 * Chart styling follows the design tokens (light/dark aware): one series in
 * --chart-1, recessive grid/axes, 4px rounded bar ends, hover tooltips.
 */
const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };
const STATUS_TEXT: Record<DayPointStatus, string> = {
  complete: "Complete",
  partial: "Not fully completed",
  none: "No answers",
  untracked: "Before tracking started",
};

function TooltipBox({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-lg bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md ring-1 ring-border">
      <p className="font-medium">{title}</p>
      {lines.map((line) => (
        <p key={line} className="type-caption text-muted-foreground">
          {line}
        </p>
      ))}
    </div>
  );
}

const percentTick = (value: number) => `${value}%`;

// ---- Daily / weekly score trend --------------------------------------------

interface TrendDatum {
  key: string;
  label: string;
  value: number | null;
  point: TrendPoint;
}

export function TrendChart({ points, average }: { points: TrendPoint[]; average: number | null }) {
  const weekly = points[0]?.unit === "week";
  const dense = points.length > 14;
  const data: TrendDatum[] = points.map((p) => ({
    key: p.key,
    label: format(parseDateKey(p.key), weekly ? "d MMM" : dense ? "d" : "EEE"),
    value: toPercent(p.score),
    point: p,
  }));
  const averagePercent = toPercent(average);

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 16, right: 8, bottom: 0, left: -12 }} barCategoryGap="20%">
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis
          dataKey="label"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: "var(--chart-axis)" }}
          interval="preserveStartEnd"
          minTickGap={8}
        />
        <YAxis
          domain={[0, 100]}
          ticks={[0, 50, 100]}
          tickFormatter={percentTick}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={48}
        />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={(props: TooltipContentProps) => {
            const datum = props.active ? (props.payload?.[0]?.payload as TrendDatum | undefined) : undefined;
            if (!datum) return null;
            const p = datum.point;
            const start = parseDateKey(p.key);
            const title =
              p.unit === "week"
                ? `Week of ${format(start, "d MMM")}${p.end !== p.key ? `–${format(parseDateKey(p.end), "d MMM")}` : ""}`
                : format(start, "EEEE d MMMM");
            return (
              <TooltipBox
                title={title}
                lines={[
                  datum.value === null ? "No score" : `Score ${datum.value}%${p.unit === "week" ? " (average)" : ""}`,
                  p.expected !== null ? `${p.answered} of ${p.expected} answered` : `${p.answered} answered`,
                  STATUS_TEXT[p.status],
                ]}
              />
            );
          }}
        />
        {averagePercent !== null && (
          <ReferenceLine
            y={averagePercent}
            stroke="var(--muted-foreground)"
            strokeDasharray="4 4"
            label={{
              value: `avg ${averagePercent}%`,
              position: "insideTopRight",
              fill: "var(--muted-foreground)",
              fontSize: 12,
            }}
          />
        )}
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={32} minPointSize={2} isAnimationActive={false}>
          {data.map((d) => (
            <Cell
              key={d.key}
              fill="var(--chart-1)"
              fillOpacity={d.point.status === "complete" ? 1 : 0.45}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---- Weekday pattern --------------------------------------------------------

export function WeekdayChart({ weekdays }: { weekdays: WeekdayScore[] }) {
  const data = weekdays.map((w) => ({
    label: format(parseDateKey(w.date), "EEE"),
    full: format(parseDateKey(w.date), "EEEE"),
    value: toPercent(w.score),
    days: w.days,
  }));
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "var(--chart-axis)" }} />
        <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={percentTick} tick={AXIS_TICK} tickLine={false} axisLine={false} width={48} />
        <Tooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={(props: TooltipContentProps) => {
            const datum = props.active ? (props.payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
            if (!datum) return null;
            return (
              <TooltipBox
                title={`${datum.full}s`}
                lines={[
                  datum.value === null ? "No score" : `Average score ${datum.value}%`,
                  `${datum.days} day${datum.days === 1 ? "" : "s"} with answers`,
                ]}
              />
            );
          }}
        />
        <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} minPointSize={2} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---- Category sparklines (small multiples) ---------------------------------

export function CategorySparkline({ series }: { series: CategoryTrendSeries }) {
  const data = series.points.map((p) => ({ key: p.key, value: toPercent(p.score) }));
  return (
    <ResponsiveContainer width="100%" height={56}>
      <LineChart data={data} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
        <YAxis domain={[0, 100]} hide />
        <Tooltip
          cursor={{ stroke: "var(--chart-axis)" }}
          content={(props: TooltipContentProps) => {
            const datum = props.active ? (props.payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
            if (!datum) return null;
            return (
              <TooltipBox
                title={`Week of ${format(parseDateKey(datum.key), "d MMM")}`}
                lines={[datum.value === null ? "No answers" : `${series.name}: ${datum.value}%`]}
              />
            );
          }}
        />
        <Line
          type="monotone"
          dataKey="value"
          stroke="var(--chart-1)"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
