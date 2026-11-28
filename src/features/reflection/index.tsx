"use client";

import { useRef, useState } from "react";
import { format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { DailyJournal } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type Field = Exclude<keyof DailyJournal, "id" | "date">;

const FIELDS: { key: Field; title: string; placeholder: string }[] = [
  { key: "achievement", title: "Biggest achievement", placeholder: "What did I do well today?" },
  { key: "failure", title: "Biggest failure", placeholder: "Where did I fall short?" },
  { key: "triggers", title: "Triggers and temptations", placeholder: "What influenced my decisions?" },
  { key: "lessons", title: "Lessons learned", placeholder: "What did I learn today?" },
  { key: "gratitude", title: "Gratitude", placeholder: "What am I grateful for?" },
  { key: "tomorrowGoal", title: "Tomorrow's improvement", placeholder: "What will I do differently?" },
];

const EMPTY: Record<Field, string> = {
  achievement: "",
  failure: "",
  triggers: "",
  lessons: "",
  gratitude: "",
  tomorrowGoal: "",
};

function ReflectionForm({
  now,
  today,
  journal,
}: {
  now: Date;
  today: string;
  journal?: DailyJournal;
}) {
  const [values, setValues] = useState<Record<Field, string>>({
    ...EMPTY,
    ...journal,
  });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useRef(journal?.id ?? crypto.randomUUID());

  function change(key: Field, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    // Debounced autosave
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      db.journals.put({ id: id.current, date: today, ...next });
    }, 500);
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        {format(now, "EEEE, d MMMM")} · all fields are optional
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
  // Read the date inside the query so it only runs in the browser.
  const data = useLiveQuery(async () => {
    const now = new Date();
    const today = format(now, "yyyy-MM-dd");
    const journal = await db.journals.where("date").equals(today).first();
    return { now, today, journal };
  }, []);

  if (!data) return null;
  // Form keeps its own state after mount; live updates don't overwrite typing.
  return <ReflectionForm now={data.now} today={data.today} journal={data.journal} />;
}
