"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { ListChecks } from "lucide-react";
import type { AnswerStatus, DailyResponse, DateKey } from "@/types";
import { useData } from "@/hooks/use-data";
import { useDateParam } from "@/hooks/use-date-param";
import { parseDateKey } from "@/lib/dates";
import { summarizeDay } from "@/lib/scoring";
import { getChecklistForDate, type ChecklistData } from "@/lib/db/checklist";
import { clearAnswer, recordAnswer } from "@/lib/db/responses";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { CategorySection, questionElementId } from "./category-section";
import { ChecklistProgressBar } from "./progress-bar";
import { useSaveQueue } from "@/hooks/use-save-queue";

/**
 * Shows `?date=yyyy-MM-dd` (past days) or today.
 * Must be rendered inside <Suspense> because it reads search params.
 */
export default function ChecklistFeature() {
  const { date, today, setDate } = useDateParam();
  if (!date || !today) return <ChecklistSkeleton />;
  // Keyed by date: collapse state and save status start fresh for each day.
  return <Checklist key={date} date={date} today={today} onDateChange={setDate} />;
}

function Checklist({
  date,
  today,
  onDateChange,
}: {
  date: DateKey;
  today: DateKey;
  onDateChange: (date: DateKey) => void;
}) {
  const data = useData(["checklist", date], () => getChecklistForDate(date));
  const save = useSaveQueue();
  const [collapsed, setCollapsed] = useState<Set<string> | null>(null);
  // Answers shown before the server confirms them (null = cleared), so a tap
  // feels instant. Each entry is removed once its save finishes: by then the
  // refreshed data has it, or (on failure) the screen reverts to what's stored.
  const [optimistic, setOptimistic] = useState<ReadonlyMap<string, AnswerStatus | null>>(() => new Map());
  // Saves run one at a time in tap order, so a quick double-tap can't land out of order.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const latestTap = useRef(new Map<string, number>());

  // Decide the initial collapse state once, when data first arrives:
  // finished categories start collapsed. Later completions don't auto-collapse
  // (content jumping while you tap would be disorienting).
  if (data && collapsed === null) setCollapsed(initiallyCollapsed(data));

  if (!data || collapsed === null) return <ChecklistSkeleton />;

  const responses = withOptimistic(data, optimistic);
  const statusById = new Map(responses.map((r) => [r.questionId, r.status]));
  const summary = summarizeDay(responses, data.questionIds);
  const nextUnanswered = data.groups
    .flatMap((g) => g.questions.map((q) => ({ questionId: q.id, categoryId: g.category.id })))
    .find((q) => !statusById.has(q.questionId));

  function answer(questionId: string, status: AnswerStatus | null) {
    const tap = (latestTap.current.get(questionId) ?? 0) + 1;
    latestTap.current.set(questionId, tap);
    setOptimistic((previous) => new Map(previous).set(questionId, status));

    save.run(() => {
      const saved = queue.current.then(() =>
        status ? recordAnswer(date, questionId, status) : clearAnswer(date, questionId)
      );
      queue.current = saved.catch(() => {});
      return saved.finally(() => {
        // A newer tap on the same question keeps its own pending value.
        if (latestTap.current.get(questionId) !== tap) return;
        setOptimistic((previous) => {
          const next = new Map(previous);
          next.delete(questionId);
          return next;
        });
      });
    });
  }

  function toggle(categoryId: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }

  function jumpTo(target: { questionId: string; categoryId: string }) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      next.delete(target.categoryId);
      return next;
    });
    // Wait for the section to expand before scrolling and focusing.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const row = document.getElementById(questionElementId(target.questionId));
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        row?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
        row?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
      })
    );
  }

  const allIds = data.groups.map((g) => g.category.id);
  const anyCollapsed = allIds.some((id) => collapsed.has(id));
  const isToday = date === today;

  return (
    <div className="flex flex-col gap-4">
      <ChecklistProgressBar
        date={date}
        today={today}
        summary={summary}
        saveStatus={save.status}
        onRetry={save.error?.retry}
        onDateChange={onDateChange}
        onNextUnanswered={nextUnanswered ? () => jumpTo(nextUnanswered) : null}
      />

      {!isToday && (
        <Alert tone="info" title={`Editing ${format(parseDateKey(date), "EEEE, d MMMM")}`}>
          Changes update that day&apos;s record.{" "}
          <button
            type="button"
            onClick={() => onDateChange(today)}
            className="cursor-pointer font-medium text-foreground underline underline-offset-4"
          >
            Back to today
          </button>
        </Alert>
      )}

      {save.status === "error" && save.error && (
        <Alert tone="destructive" title="Your last answer wasn't saved">
          {save.error.message} Tap Retry above, or answer again.
        </Alert>
      )}

      {data.groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={ListChecks}
            title="No questions for this day"
            description="Choose which questions belong on your nightly checklist in Settings."
            action={
              <Link href="/settings" className={buttonVariants({ size: "sm" })}>
                Open settings
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed(anyCollapsed ? new Set() : new Set(allIds))}
            >
              {anyCollapsed ? "Expand all" : "Collapse all"}
            </Button>
          </div>
          {data.groups.map((group) => (
            <CategorySection
              key={group.category.id}
              group={group}
              statusById={statusById}
              open={!collapsed.has(group.category.id)}
              onToggle={() => toggle(group.category.id)}
              onAnswer={answer}
            />
          ))}
        </>
      )}

      {summary.isComplete && (
        <Alert tone="success" title={`All ${summary.expected} questions answered`}>
          {isToday ? (
            <>
              Thank you for being honest with yourself.{" "}
              <Link href="/reflection" className="font-medium text-foreground underline underline-offset-4">
                Reflect on your day
              </Link>
            </>
          ) : (
            "This day's checklist is complete."
          )}
        </Alert>
      )}
    </div>
  );
}

/** The stored answers with any not-yet-confirmed taps applied on top. */
function withOptimistic(
  data: ChecklistData,
  optimistic: ReadonlyMap<string, AnswerStatus | null>
): Pick<DailyResponse, "questionId" | "status" | "goodAnswer">[] {
  if (optimistic.size === 0) return data.responses;
  const stored = new Map(data.responses.map((r) => [r.questionId, r]));
  const questions = new Map(data.groups.flatMap((g) => g.questions).map((q) => [q.id, q]));
  const merged: Pick<DailyResponse, "questionId" | "status" | "goodAnswer">[] = data.responses.filter(
    (r) => !optimistic.has(r.questionId)
  );
  for (const [questionId, status] of optimistic) {
    // Changing an answer keeps its original snapshot (same as the database does).
    const goodAnswer = stored.get(questionId)?.goodAnswer ?? questions.get(questionId)?.goodAnswer;
    if (status && goodAnswer) merged.push({ questionId, status, goodAnswer });
  }
  return merged;
}

function initiallyCollapsed(data: ChecklistData): Set<string> {
  const answered = new Set(data.responses.map((r) => r.questionId));
  return new Set(
    data.groups
      .filter((g) => g.questions.every((q) => answered.has(q.id)))
      .map((g) => g.category.id)
  );
}

export function ChecklistSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Loading checklist">
      <div className="flex flex-col gap-3 border-b pb-3">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-1.5 w-full" />
      </div>
      {[0, 1, 2].map((i) => (
        <Card key={i} className="gap-3">
          <div className="flex flex-col gap-3 px-4 sm:px-5">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-1 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}
