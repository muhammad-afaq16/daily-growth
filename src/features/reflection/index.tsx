"use client";

import { useRef, useState } from "react";
import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import type { DateKey, Reflection, ReflectionField, ReflectionFields } from "@/types";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { parseDateKey } from "@/lib/dates";
import { getReflection, pickReflectionFields, saveReflection } from "@/lib/db/reflections";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

const FIELDS: { key: ReflectionField; title: string; placeholder: string }[] = [
  { key: "achievement", title: "Biggest achievement", placeholder: "What did I do well today?" },
  { key: "failure", title: "Biggest failure", placeholder: "Where did I fall short?" },
  { key: "triggers", title: "Triggers and temptations", placeholder: "What influenced my decisions?" },
  { key: "lessons", title: "Lessons learned", placeholder: "What did I learn today?" },
  { key: "gratitude", title: "Gratitude", placeholder: "What am I grateful for?" },
  { key: "tomorrowGoal", title: "Tomorrow's improvement", placeholder: "What will I do differently?" },
];

function ReflectionForm({ date, reflection }: { date: DateKey; reflection?: Reflection }) {
  const [values, setValues] = useState<ReflectionFields>(() =>
    pickReflectionFields(reflection ?? {})
  );
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function change(key: ReflectionField, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    // Debounced autosave
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      saveReflection(date, next).catch((error: unknown) => {
        console.error("Failed to save reflection", error);
      });
    }, 500);
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {format(parseDateKey(date), "EEEE, d MMMM")} · all fields are optional
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        {FIELDS.map((f) => (
          <Card key={f.key}>
            <CardContent className="space-y-2">
              <label htmlFor={f.key} className="text-sm font-semibold">
                {f.title}
              </label>
              <Textarea
                id={f.key}
                value={values[f.key]}
                placeholder={f.placeholder}
                onChange={(e) => change(f.key, e.target.value)}
                className="min-h-32 resize-none bg-background"
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function ReflectionFeature() {
  const today = useLogicalToday();
  const data = useLiveQuery(
    async () => (today ? { date: today, reflection: await getReflection(today) } : null),
    [today]
  );

  if (!data) return null;
  // Form keeps its own state after mount; live updates don't overwrite typing.
  // Keyed by date so a day rollover starts a fresh form.
  return <ReflectionForm key={data.date} date={data.date} reflection={data.reflection} />;
}
