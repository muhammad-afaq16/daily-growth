"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Lock } from "lucide-react";
import type { DateKey, Reflection, ReflectionField, ReflectionFields } from "@/types";
import { useAutosave } from "@/hooks/use-autosave";
import { useData } from "@/hooks/use-data";
import { useDateParam } from "@/hooks/use-date-param";
import { parseDateKey } from "@/lib/dates";
import { getReflection, pickReflectionFields, saveReflection } from "@/lib/db/reflections";
import { REFLECTION_SECTIONS, type ReflectionPrompt } from "@/lib/reflection-prompts";
import { DateNavigator } from "@/components/date-navigator";
import { Section } from "@/components/layout/page";
import { SaveIndicator } from "@/components/save-indicator";
import { StickyBar } from "@/components/sticky-bar";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

/**
 * Shows `?date=yyyy-MM-dd` (past days) or today.
 * Must be rendered inside <Suspense> because it reads search params.
 */
export default function ReflectionFeature() {
  const { date, today, setDate } = useDateParam();
  if (!date || !today) return <ReflectionSkeleton />;
  // Keyed by date: switching days flushes the old form and starts a fresh one.
  return <ReflectionLoader key={date} date={date} today={today} onDateChange={setDate} />;
}

function ReflectionLoader({
  date,
  today,
  onDateChange,
}: {
  date: DateKey;
  today: DateKey;
  onDateChange: (date: DateKey) => void;
}) {
  // Wrapped in an object so "loading" (undefined) differs from "no reflection yet".
  const data = useData(["reflection", date], async () => ({ reflection: await getReflection(date) }));
  if (!data) return <ReflectionSkeleton />;
  return (
    <ReflectionForm date={date} today={today} initial={data.reflection} onDateChange={onDateChange} />
  );
}

function ReflectionForm({
  date,
  today,
  initial,
  onDateChange,
}: {
  date: DateKey;
  today: DateKey;
  initial: Reflection | undefined;
  onDateChange: (date: DateKey) => void;
}) {
  // The form owns the text after mount, so refreshed data (after our own
  // saves, or on returning to the tab) never overwrites what's being typed.
  const [values, setValues] = useState<ReflectionFields>(() => pickReflectionFields(initial ?? {}));
  const autosave = useAutosave<ReflectionFields>((fields) => saveReflection(date, fields));
  const isToday = date === today;

  function change(key: ReflectionField, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    autosave.schedule(next);
  }

  return (
    <div className="flex flex-col gap-8">
      <StickyBar>
        <div className="flex items-center justify-between gap-2">
          <DateNavigator date={date} max={today} onChange={onDateChange} />
          <SaveIndicator
            status={autosave.status}
            savedAt={autosave.savedAt}
            onRetry={() => void autosave.flush()}
            idleText="Saves as you write"
          />
        </div>
      </StickyBar>

      {!isToday && (
        <Alert tone="info" title={`Writing for ${format(parseDateKey(date), "EEEE, d MMMM")}`}>
          You can add to or edit past reflections at any time.{" "}
          <button
            type="button"
            onClick={() => onDateChange(today)}
            className="cursor-pointer font-medium text-foreground underline underline-offset-4"
          >
            Back to today
          </button>
        </Alert>
      )}

      {autosave.status === "error" && (
        <Alert tone="destructive" title="Your reflection wasn't saved">
          {autosave.error} Your text is still here. Tap Retry above.
        </Alert>
      )}

      {REFLECTION_SECTIONS.map((section) => (
        <Section key={section.id} title={section.title} description={section.description}>
          <Card>
            <CardContent className="flex flex-col gap-6">
              {section.prompts.map((prompt) => (
                <PromptField
                  key={prompt.key}
                  prompt={prompt}
                  value={values[prompt.key]}
                  onChange={(value) => change(prompt.key, value)}
                  onBlur={() => void autosave.flush()}
                />
              ))}
            </CardContent>
          </Card>
        </Section>
      ))}

      <p className="flex items-start gap-2 type-caption text-muted-foreground">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Your reflections are private: they&apos;re saved to your account and only you can see them.
      </p>
    </div>
  );
}

function PromptField({
  prompt,
  value,
  onChange,
  onBlur,
}: {
  prompt: ReflectionPrompt;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const id = `reflection-${prompt.key}`;
  const hintId = prompt.hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{prompt.question}</Label>
      {prompt.hint && (
        <p id={hintId} className="-mt-1 type-caption text-muted-foreground">
          {prompt.hint}
        </p>
      )}
      <Textarea
        id={id}
        value={value}
        placeholder={prompt.placeholder}
        aria-describedby={hintId}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className="min-h-20 type-body"
      />
    </div>
  );
}

export function ReflectionSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy aria-label="Loading reflection">
      <Skeleton className="h-8 w-60" />
      {[3, 2].map((fields, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="h-5 w-36" />
          <Card>
            <CardContent className="flex flex-col gap-6">
              {Array.from({ length: fields }, (_, j) => (
                <div key={j} className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-64" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ))}
    </div>
  );
}
