"use client";

import { useRef, useState } from "react";
import { addMonths, format } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DateKey } from "@/types";
import { useData } from "@/hooks/use-data";
import { useDateParam } from "@/hooks/use-date-param";
import { getMonthRange, parseDateKey, toDateKey } from "@/lib/dates";
import { formatPercent } from "@/lib/scoring";
import { getDayRecord, getDayRecordsInRange } from "@/lib/db/days";
import { getFirstRecordedDate } from "@/lib/db/history";
import { getActiveChecklist, getQuestionBank } from "@/lib/db/questions";
import { getReflection, getReflectionsInRange } from "@/lib/db/reflections";
import { getResponsesForDate, getResponsesInRange } from "@/lib/db/responses";
import { getSettings } from "@/lib/db/settings";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip } from "@/components/ui/tooltip";
import { DayDetail, type DetailTab } from "./day-detail";
import { buildDayDetail, buildMonth, type HistoryDayStatus, type MonthModel } from "./model";
import { CalendarLegend, MonthCalendar } from "./month-calendar";

const monthOf = (date: DateKey) => getMonthRange(date).start;

/**
 * Selected day lives in `?date=` (shareable, and the Back button works);
 * the visible month is local state. Render inside <Suspense>.
 */
export default function HistoryFeature() {
  const { date, today, setDate } = useDateParam();
  if (!date || !today) return <HistorySkeleton />;
  return <History selected={date} today={today} onSelect={setDate} />;
}

function History({
  selected,
  today,
  onSelect,
}: {
  selected: DateKey;
  today: DateKey;
  onSelect: (date: DateKey) => void;
}) {
  const [month, setMonth] = useState<DateKey>(() => monthOf(selected));
  const [tab, setTab] = useState<DetailTab>("checklist");
  const detailRef = useRef<HTMLDivElement>(null);

  // Only the visible month is read (plus one lookup for the first record).
  // The previous month stays on screen while the next one loads.
  const monthData = useData(
    ["history-month", month, today],
    async () => {
      const range = getMonthRange(month);
      const [settings, firstRecordedDate, checklist, responses, dayRecords, reflections] = await Promise.all([
        getSettings(),
        getFirstRecordedDate(),
        getActiveChecklist(),
        getResponsesInRange(range),
        getDayRecordsInRange(range),
        getReflectionsInRange(range),
      ]);
      return {
        weekStartsOn: settings.weekStartsOn,
        model: buildMonth({
          range,
          today,
          weekStartsOn: settings.weekStartsOn,
          firstRecordedDate,
          activeQuestionIds: checklist.questions.map((q) => q.id),
          responses,
          dayRecords,
          reflections,
        }),
      };
    },
    { keepPrevious: true }
  );

  const detail = useData(["history-day", selected, today], async () => {
    const [checklist, bank, responses, dayRecord, reflection] = await Promise.all([
      getActiveChecklist(),
      getQuestionBank(),
      getResponsesForDate(selected),
      getDayRecord(selected),
      getReflection(selected),
    ]);
    return buildDayDetail({
      date: selected,
      today,
      activeQuestionIds: checklist.questions.map((q) => q.id),
      responses,
      dayRecord,
      questions: bank.questions,
      categories: bank.categories,
      reflection,
    });
  });

  function select(date: DateKey) {
    onSelect(date);
    setMonth(monthOf(date));
    // On narrow screens the detail is below the calendar: bring it into view.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      requestAnimationFrame(() => detailRef.current?.scrollIntoView({ block: "start" }));
    }
  }

  const monthDate = parseDateKey(month);
  const isCurrentMonth = month === monthOf(today);
  const shiftMonth = (delta: number) => setMonth(toDateKey(addMonths(monthDate, delta)));

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6">
      <Card>
        <CardHeader>
          <CardTitle as="h2" aria-live="polite">
            {format(monthDate, "MMMM yyyy")}
          </CardTitle>
          <CardDescription>{monthData ? <MonthSummary model={monthData.model} /> : " "}</CardDescription>
          <CardAction className="flex items-center gap-1">
            {!(isCurrentMonth && selected === today) && (
              <Button variant="ghost" size="sm" onClick={() => select(today)}>
                Today
              </Button>
            )}
            <Tooltip content="Previous month">
              <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
                <ChevronLeft />
              </Button>
            </Tooltip>
            <Tooltip content="Next month">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Next month"
                disabled={isCurrentMonth}
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight />
              </Button>
            </Tooltip>
          </CardAction>
        </CardHeader>
        <CardContent>
          {monthData ? (
            <MonthCalendar
              model={monthData.model}
              selected={selected}
              today={today}
              weekStartsOn={monthData.weekStartsOn}
              onSelect={select}
              onMonthChange={setMonth}
            />
          ) : (
            <Skeleton className="h-80 w-full" />
          )}
        </CardContent>
        <CardFooter>
          <CalendarLegend />
        </CardFooter>
      </Card>

      <div ref={detailRef} className="scroll-mt-20 md:scroll-mt-4">
        {detail ? (
          <DayDetail
            detail={detail}
            status={statusFor(selected, detail.summary, monthData?.model)}
            today={today}
            tab={tab}
            onTabChange={setTab}
          />
        ) : (
          <Skeleton className="h-96 w-full rounded-xl" />
        )}
      </div>
    </div>
  );
}

function MonthSummary({ model }: { model: MonthModel }) {
  const s = model.summary;
  if (s.trackedDays === 0 && s.reflections === 0) return <>No records this month.</>;
  return (
    <>
      {s.recordedDays} of {s.trackedDays} days recorded · {s.completeDays} complete · average score{" "}
      {formatPercent(s.averageScore)} · {s.reflections} reflection{s.reflections === 1 ? "" : "s"}
    </>
  );
}

/** Prefer the calendar's status (knows "before tracking"); fall back for other months. */
function statusFor(
  date: DateKey,
  summary: { isComplete: boolean; answered: number },
  model: MonthModel | undefined
): HistoryDayStatus {
  const fromCalendar = model?.weeks.flat().find((d) => d?.date === date);
  if (fromCalendar) return fromCalendar.status;
  return summary.isComplete ? "complete" : summary.answered > 0 ? "partial" : "none";
}

export function HistorySkeleton() {
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-6" aria-busy aria-label="Loading history">
      <Skeleton className="h-[30rem] w-full rounded-xl" />
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}
