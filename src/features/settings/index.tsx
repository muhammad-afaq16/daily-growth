"use client";

import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import type { Category, Question } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const BTN = "h-8.5 px-3 text-xs font-semibold";

export default function SettingsFeature() {
  const data = useLiveQuery(async () => {
    const [categories, questions] = await Promise.all([
      db.categories.orderBy("order").toArray(),
      db.questions.orderBy("order").toArray(),
    ]);
    return { categories, questions };
  }, []);

  // `null` = closed, `"new"` = adding, otherwise the category being edited
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [questionsFor, setQuestionsFor] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  if (!data) return null;
  const { categories, questions } = data;
  const questionCategory = categories.find((c) => c.id === questionsFor);

  async function exportJson() {
    const dump = {
      version: 1,
      categories: await db.categories.toArray(),
      questions: await db.questions.toArray(),
      responses: await db.responses.toArray(),
      journals: await db.journals.toArray(),
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `selftrack-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    try {
      const dump = JSON.parse(await file.text());
      const keys = ["categories", "questions", "responses", "journals"] as const;
      if (!keys.every((k) => Array.isArray(dump[k]))) {
        throw new Error("Not a SelfTrack backup file.");
      }
      if (!window.confirm("Importing replaces all current data. Continue?")) {
        return;
      }
      await db.transaction(
        "rw",
        [db.categories, db.questions, db.responses, db.journals],
        async () => {
          await Promise.all(keys.map((k) => db[k].clear()));
          await db.categories.bulkPut(dump.categories);
          await db.questions.bulkPut(dump.questions);
          await db.responses.bulkPut(dump.responses);
          await db.journals.bulkPut(dump.journals);
        }
      );
      setMessage("Backup imported.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import failed.");
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardContent>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Categories</h2>
            <Button className={BTN} onClick={() => setEditing("new")}>
              + Add category
            </Button>
          </div>
          <ul className="divide-y border-t">
            {categories.length === 0 && (
              <li className="py-3 text-sm text-muted-foreground">
                No categories yet.
              </li>
            )}
            {categories.map((c) => {
              const count = questions.filter((q) => q.categoryId === c.id).length;
              return (
                <li
                  key={c.id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 py-2",
                    c.archived && "opacity-60"
                  )}
                >
                  <div>
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {count} question{count === 1 ? "" : "s"}
                      {c.archived && " · archived"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" className={BTN} onClick={() => setQuestionsFor(c.id)}>
                      Questions
                    </Button>
                    <Button variant="outline" className={BTN} onClick={() => setEditing(c)}>
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      className={BTN}
                      onClick={() => db.categories.update(c.id, { archived: !c.archived })}
                    >
                      {c.archived ? "Restore" : "Archive"}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Backup</h2>
              <p className="text-xs text-muted-foreground">
                {message || "Your data is stored only on this device."}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className={BTN} onClick={exportJson}>
                Export JSON
              </Button>
              <Button variant="outline" className={BTN} onClick={() => fileRef.current?.click()}>
                Import JSON
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importJson(f);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {editing && (
        <CategoryDialog
          key={editing === "new" ? "new" : editing.id}
          category={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}

      {questionCategory && (
        <QuestionsDialog
          category={questionCategory}
          questions={questions.filter((q) => q.categoryId === questionCategory.id)}
          onClose={() => setQuestionsFor(null)}
        />
      )}
    </div>
  );
}

function CategoryDialog({
  category,
  onClose,
}: {
  category: Category | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (category) {
      await db.categories.update(category.id, { name: trimmed });
    } else {
      const last = await db.categories.orderBy("order").last();
      await db.categories.add({
        id: crypto.randomUUID(),
        name: trimmed,
        icon: "folder",
        order: (last?.order ?? 0) + 1,
        archived: false,
      });
    }
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "Add category"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Input
            autoFocus
            value={name}
            placeholder="Category name"
            onChange={(e) => setName(e.target.value)}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function QuestionsDialog({
  category,
  questions,
  onClose,
}: {
  category: Category;
  questions: Question[];
  onClose: () => void;
}) {
  const [text, setText] = useState("");

  async function add() {
    const trimmed = text.trim();
    if (!trimmed) return;
    const last = await db.questions.orderBy("order").last();
    await db.questions.add({
      id: crypto.randomUUID(),
      categoryId: category.id,
      text: trimmed,
      goodAnswer: "yes",
      active: true,
      order: (last?.order ?? 0) + 1,
    });
    setText("");
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{category.name} · Questions</DialogTitle>
        </DialogHeader>

        <ul className="max-h-80 divide-y overflow-y-auto">
          {questions.length === 0 && (
            <li className="py-2 text-sm text-muted-foreground">No questions yet.</li>
          )}
          {questions.map((q) => (
            <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className={cn("text-sm", !q.active && "text-muted-foreground line-through")}>
                {q.text}
              </span>
              <div className="flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  title="Which answer counts as good"
                  onClick={() =>
                    db.questions.update(q.id, {
                      goodAnswer: q.goodAnswer === "yes" ? "no" : "yes",
                    })
                  }
                >
                  Good: {q.goodAnswer === "yes" ? "Yes" : "No"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => db.questions.update(q.id, { active: !q.active })}
                >
                  {q.active ? "Hide" : "Show"}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (window.confirm("Delete this question? Past answers are kept.")) {
                      db.questions.delete(q.id);
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input
            value={text}
            placeholder="New question, e.g. Did I read Quran today?"
            onChange={(e) => setText(e.target.value)}
          />
          <Button type="submit" disabled={!text.trim()}>
            Add
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
