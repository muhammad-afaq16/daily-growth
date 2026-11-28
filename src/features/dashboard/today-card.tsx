import Link from "next/link";
import { ArrowRight, Circle, CircleCheck, CircleMinus, CircleX, ListChecks, PartyPopper } from "lucide-react";
import type { DaySummary } from "@/lib/scoring";
import { formatPercent, toPercent } from "@/lib/scoring";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Progress } from "@/components/ui/progress";
import { Stat } from "@/components/ui/stat";
import { cn } from "@/lib/utils";

/** How did today go? Completion and score side by side, then one next step. */
export function TodayCard({ summary, className }: { summary: DaySummary; className?: string }) {
  const expected = summary.expected ?? 0;
  const remaining = summary.unanswered ?? 0;
  const scored = summary.good + summary.bad;

  if (expected === 0) {
    return (
      <Card className={className}>
        <EmptyState
          icon={ListChecks}
          title="No questions to ask yet"
          description="Choose which questions belong on your nightly checklist."
          action={
            <Link href="/settings" className={buttonVariants({ size: "sm" })}>
              Open settings
            </Link>
          }
        />
      </Card>
    );
  }

  const description = summary.isComplete
    ? "Every question answered. Well done."
    : summary.answered === 0
      ? `${expected} questions waiting for tonight.`
      : `${remaining} question${remaining === 1 ? "" : "s"} left.`;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle as="h2">Tonight&apos;s checklist</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <Stat
            label="Answered"
            value={
              <>
                {summary.answered}
                <span className="text-muted-foreground"> / {expected}</span>
              </>
            }
            hint={`${toPercent(summary.completion) ?? 0}% complete · N/A counts as answered`}
          >
            <Progress
              value={toPercent(summary.completion) ?? 0}
              tone={summary.isComplete ? "success" : "primary"}
              aria-label="Checklist completion"
            />
          </Stat>
          <Stat
            label={summary.isComplete || summary.score === null ? "Score" : "Score so far"}
            value={formatPercent(summary.score)}
            hint={
              scored === 0
                ? "Appears once you answer Yes or No"
                : `${summary.good} good of ${scored} answered Yes/No · N/A not counted`
            }
          >
            <Progress value={toPercent(summary.score) ?? 0} aria-label="Today's score" />
          </Stat>
        </div>

        <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Breakdown">
          <Breakdown icon={CircleCheck} className="text-success" count={summary.good} label="good" />
          <Breakdown icon={CircleX} className="text-warning" count={summary.bad} label="missed" />
          <Breakdown icon={CircleMinus} className="text-muted-foreground" count={summary.na} label="N/A" />
          <Breakdown icon={Circle} className="text-muted-foreground" count={remaining} label="left" />
        </ul>
      </CardContent>

      <CardFooter className="justify-between">
        {summary.isComplete ? (
          <>
            <span className="flex items-center gap-2 text-success">
              <PartyPopper className="size-4" aria-hidden />
              <span className="font-medium">Checklist complete</span>
            </span>
            <Link href="/daily-checklist" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Review answers
            </Link>
          </>
        ) : (
          <Link href="/daily-checklist" className={cn(buttonVariants(), "w-full sm:w-auto")}>
            {summary.answered === 0 ? "Start checklist" : "Continue checklist"}
            <ArrowRight aria-hidden />
          </Link>
        )}
      </CardFooter>
    </Card>
  );
}

function Breakdown({
  icon: Icon,
  className,
  count,
  label,
}: {
  icon: typeof Circle;
  className: string;
  count: number;
  label: string;
}) {
  return (
    <li className="flex items-center gap-1.5">
      <Icon className={cn("size-4", className)} aria-hidden />
      <span className="font-medium tabular-nums">{count}</span>
      <span className="text-muted-foreground">{label}</span>
    </li>
  );
}
