import Link from "next/link";
import { BookOpen, CircleCheck, Sparkles, Target, TrendingDown, TrendingUp } from "lucide-react";
import type { MissedQuestion } from "@/lib/scoring";
import { formatPercent, toPercent } from "@/lib/scoring";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { ATTENTION_DAYS, type CategoryTrend } from "./model";

/** What should I focus on? Yesterday's intention + tonight's reflection. */
export function FocusCard({
  focus,
  reflectionWritten,
  className,
}: {
  focus: string | null;
  reflectionWritten: boolean;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle as="h2">Today&apos;s focus</CardTitle>
        <CardDescription>
          {focus ? "Your goal from yesterday's reflection" : "Set by your reflection each night"}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        {focus ? (
          <figure className="flex gap-3 rounded-lg bg-accent px-3.5 py-3 text-accent-foreground">
            <Target className="mt-0.5 size-4 shrink-0" aria-hidden />
            <blockquote className="type-body font-medium whitespace-pre-line">{focus}</blockquote>
          </figure>
        ) : (
          <p className="text-muted-foreground">
            In tonight&apos;s reflection, write one thing to improve tomorrow. It will appear here as
            tomorrow&apos;s focus.
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
          {reflectionWritten ? (
            <>
              <span className="flex items-center gap-2">
                <CircleCheck className="size-4 text-success" aria-hidden />
                Reflection written
              </span>
              <Link href="/reflection" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Edit
              </Link>
            </>
          ) : (
            <>
              <span className="flex items-center gap-2 text-muted-foreground">
                <BookOpen className="size-4" aria-hidden />
                Not reflected yet
              </span>
              <Link href="/reflection" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Write reflection
              </Link>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** What keeps slipping? Recurring misses only — not every single "no". */
export function AttentionCard({
  items,
  hasData,
  className,
}: {
  items: MissedQuestion[];
  hasData: boolean;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle as="h2">Needs attention</CardTitle>
        <CardDescription>Missed at least twice in the last {ATTENTION_DAYS} days</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        {items.length === 0 ? (
          <EmptyState
            size="sm"
            icon={Sparkles}
            title={hasData ? "No repeated misses" : "Not enough answers yet"}
            description={
              hasData
                ? "Nothing has slipped more than once recently. Keep going."
                : "Patterns show up here after a few days of answers."
            }
            className="my-auto"
          />
        ) : (
          <ol className="flex flex-col divide-y">
            {items.map((item) => (
              <li key={item.questionId} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <p className="font-medium">{item.questionText}</p>
                <p className="type-caption text-muted-foreground">
                  Missed {item.count} of {item.scored} days answered
                </p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

/** Which areas are improving? Pooled category scores this week vs last. */
export function CategoriesCard({ categories, className }: { categories: CategoryTrend[]; className?: string }) {
  const hasData = categories.some((c) => c.score !== null);
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle as="h2">Categories this week</CardTitle>
        <CardDescription>
          Share of good answers in each area · N/A not counted · change vs the same days last week
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <EmptyState
            size="sm"
            title="No answers this week yet"
            description="Category scores appear once you answer Yes or No."
          />
        ) : (
          <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
            {categories.map((c) => (
              <CategoryRow key={c.categoryId} category={c} />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function CategoryRow({ category: c }: { category: CategoryTrend }) {
  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium">{c.name}</span>
          {c.highlight === "strongest" && <Badge tone="success">Strongest</Badge>}
          {c.highlight === "weakest" && <Badge tone="warning">Needs focus</Badge>}
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {c.change !== null && c.change !== 0 && <CategoryChange change={c.change} />}
          <span className="w-10 text-right font-semibold tabular-nums">{formatPercent(c.score)}</span>
        </div>
      </div>
      <Progress
        value={toPercent(c.score) ?? 0}
        size="sm"
        aria-label={`${c.name} score this week`}
      />
      <p className="type-caption text-muted-foreground">
        {c.scored === 0 ? "No Yes/No answers yet" : `${c.good} good of ${c.scored}`}
      </p>
    </li>
  );
}

function CategoryChange({ change }: { change: number }) {
  const up = change > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={cn("flex items-center gap-1 type-caption", up ? "text-success" : "text-muted-foreground")}>
      <Icon className="size-3.5" aria-hidden />
      <span className="tabular-nums">
        {up ? "+" : "−"}
        {Math.abs(change)}
      </span>
      <span className="sr-only">points vs last week</span>
    </span>
  );
}
