"use client";

import { useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getISODay,
  startOfMonth,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import type { DateKey } from "@/types";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { parseDateKey, toDateKey } from "@/lib/dates";
import { formatPercent, summarizeDay } from "@/lib/scoring";
import { db } from "@/lib/db";
import { hasReflectionContent } from "@/lib/db/reflections";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function HistoryFeature() {
  const today = useLogicalToday();
  return today ? <History today={today} /> : null;
}

function History({ today }: { today: DateKey }) {
  const [month, setMonth] = useState<Date | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<"checklist" | "journal" | null>(null);

  // TODO(Phase 6): query only the visible month instead of every record.
  const data = useLiveQuery(async () => {
    const [responses, reflections, days] = await Promise.all([
      db.responses.toArray(),
      db.reflections.toArray(),
      db.days.toArray(),
    ]);
    return { responses, reflections, days };
  }, []);

  if (!data) return null;

  const { responses, reflections, days: dayRecords } = data;
  const shownMonth = month ?? startOfMonth(parseDateKey(today));
  const selected = picked ?? today;

  const byDate = new Map<string, typeof responses>();
  for (const r of responses) {
    byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  }
  const journalByDate = new Map(
    reflections.filter(hasReflectionContent).map((j) => [j.date, j])
  );
  const dayRecordByDate = new Map(dayRecords.map((d) => [d.date, d]));
  const firstRecorded = [...byDate.keys()].sort()[0];

  const days = eachDayOfInterval({
    start: startOfMonth(shownMonth),
    end: endOfMonth(shownMonth),
  });
  const blanks = getISODay(days[0]) - 1;

  const dayResponses = byDate.get(selected) ?? [];
  const summary = summarizeDay(
    dayResponses,
    dayRecordByDate.get(selected)?.questionIds ?? null
  );
  const journal = journalByDate.get(selected);
  const selectedDate = parseDateKey(selected);

  function select(date: string) {
    setPicked(date);
    setView(null);
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[2fr_1.2fr]">
      <Card>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {format(shownMonth, "MMMM yyyy")}
            </h2>
            <div className="flex">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Previous month"
                onClick={() => setMonth(subMonths(shownMonth, 1))}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next month"
                onClick={() => setMonth(addMonths(shownMonth, 1))}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {days.map((d) => {
              const key = toDateKey(d);
              const recorded = byDate.has(key);
              const isFuture = key > today;
              const missing =
                !recorded && !isFuture && !!firstRecorded && key > firstRecorded;
              const isSelected = key === selected;
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isFuture}
                  onClick={() => select(key)}
                  className={cn(
                    "flex h-14 items-center justify-center rounded-lg border border-transparent text-sm transition-colors sm:h-[70px]",
                    recorded && "bg-muted hover:bg-muted/70",
                    missing &&
                      "border-dashed border-muted-foreground/50 text-muted-foreground",
                    isFuture && "text-muted-foreground",
                    isToday && !isSelected && "border-2 border-primary",
                    isSelected &&
                      "bg-primary text-primary-foreground hover:bg-primary"
                  )}
                >
                  {format(d, "d")}
                </button>
              );
            })}
          </div>

          <p className="pt-3 text-xs text-muted-foreground">
            Grey: recorded · Dashed: missing · Black: selected · Outline: today
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2">
          <h2 className="text-base font-semibold">
            {format(selectedDate, "EEEE, d MMMM")}
          </h2>
          <Row label="Score" value={formatPercent(summary.score)} />
          <Row
            label="Checklist"
            value={
              !dayResponses.length
                ? "Not answered"
                : summary.expected === null
                  ? `${dayResponses.length} answered`
                  : `${summary.answered} / ${summary.expected} answered`
            }
          />
          <Row label="Journal" value={journal ? "Written" : "Not written"} />

          <div className="space-y-2 pt-1">
            <Button
              className="w-full"
              disabled={!dayResponses.length}
              onClick={() => setView(view === "checklist" ? null : "checklist")}
            >
              View checklist
            </Button>
            <Button
              variant="outline"
              className="w-full"
              disabled={!journal}
              onClick={() => setView(view === "journal" ? null : "journal")}
            >
              View journal
            </Button>
          </div>

          {view === "checklist" && (
            <ul className="divide-y border-t pt-1 text-sm">
              {dayResponses.map((r) => (
                <li key={r.id} className="flex justify-between gap-3 py-1.5">
                  <span>{r.questionText}</span>
                  <span className="shrink-0 text-muted-foreground uppercase">
                    {r.status}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {view === "journal" && journal && (
            <dl className="space-y-3 border-t pt-3 text-sm">
              {[
                ["Biggest achievement", journal.achievement],
                ["Biggest failure", journal.failure],
                ["Triggers and temptations", journal.triggers],
                ["Lessons learned", journal.lessons],
                ["Gratitude", journal.gratitude],
                ["Tomorrow's improvement", journal.tomorrowGoal],
              ]
                .filter(([, text]) => text)
                .map(([title, text]) => (
                  <div key={title}>
                    <dt className="font-medium">{title}</dt>
                    <dd className="whitespace-pre-wrap text-muted-foreground">
                      {text}
                    </dd>
                  </div>
                ))}
            </dl>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span>{label}</span>
      <span className="text-xs text-muted-foreground">{value}</span>
    </div>
  );
}
