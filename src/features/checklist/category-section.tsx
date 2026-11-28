"use client";

import { useId } from "react";
import { Check, ChevronDown } from "lucide-react";
import type { AnswerStatus } from "@/types";
import type { ChecklistGroup } from "@/lib/checklist";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { AnswerControl } from "./answer-control";

export function questionElementId(questionId: string) {
  return `q-${questionId}`;
}

/** One category: a header that collapses its questions and shows its progress. */
export function CategorySection({
  group,
  statusById,
  open,
  onToggle,
  onAnswer,
}: {
  group: ChecklistGroup;
  statusById: Map<string, AnswerStatus>;
  open: boolean;
  onToggle: () => void;
  onAnswer: (questionId: string, status: AnswerStatus | null) => void;
}) {
  const panelId = useId();
  const total = group.questions.length;
  const answered = group.questions.filter((q) => statusById.has(q.id)).length;
  const complete = answered === total;

  return (
    <Card className="gap-0 py-0">
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full cursor-pointer flex-col gap-2.5 px-4 py-4 text-left transition-colors outline-none hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
        >
          <span className="flex w-full items-center gap-3">
            <span className="min-w-0 flex-1 truncate type-card-title">{group.category.name}</span>
            {complete ? (
              <Badge tone="success">
                <Check aria-hidden /> Done
              </Badge>
            ) : (
              <span className="type-caption text-muted-foreground tabular-nums">
                {answered}/{total}
                <span className="sr-only"> answered</span>
              </span>
            )}
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                open && "rotate-180"
              )}
              aria-hidden
            />
          </span>
          <Progress
            value={(answered / total) * 100}
            size="sm"
            tone={complete ? "success" : "primary"}
            aria-hidden
            className="w-full"
          />
        </button>
      </h2>

      <ul id={panelId} hidden={!open} className="divide-y border-t px-4 sm:px-5">
        {group.questions.map((question) => {
          const labelId = `${questionElementId(question.id)}-label`;
          return (
            <li
              key={question.id}
              id={questionElementId(question.id)}
              className="flex scroll-mt-48 flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <p id={labelId} className="type-body">
                {question.text}
              </p>
              <AnswerControl
                value={statusById.get(question.id)}
                goodAnswer={question.goodAnswer}
                labelledBy={labelId}
                onChange={(status) => onAnswer(question.id, status)}
              />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
