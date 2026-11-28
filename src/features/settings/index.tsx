"use client";

import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { Category, Question } from "@/types";
import { toDateKey } from "@/lib/dates";
import { createBackup, parseBackup, restoreBackup } from "@/lib/db/backup";
import { addCategory, renameCategory, setCategoryArchived } from "@/lib/db/categories";
import {
  addQuestion,
  deleteQuestion,
  getQuestionBank,
  updateQuestion,
} from "@/lib/db/questions";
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

function logError(action: string) {
  return (error: unknown) => console.error(`Failed to ${action}`, error);
}

export default function SettingsFeature() {
  const data = useLiveQuery(getQuestionBank, []);

  // `null` = closed, `"new"` = adding, otherwise the category being edited
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [questionsFor, setQuestionsFor] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  if (!data) return null;
  const { categories, questions } = data;
  const questionCategory = categories.find((c) => c.id === questionsFor);

  async function exportJson() {
    try {
      const backup = await createBackup();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" })
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = `selftrack-backup-${toDateKey(new Date())}.json`;
      a.click();
      // Revoking synchronously can cancel the download in some browsers.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Export failed.");
    }
  }

  async function importJson(file: File) {
    try {
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        throw new Error("This file is not valid JSON.");
      }
      const backup = parseBackup(raw);
      if (!window.confirm("Importing replaces all current data. Continue?")) {
        return;
      }
      await restoreBackup(backup);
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
            <Button size="sm" onClick={() => setEditing("new")}>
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
                    <Button variant="outline" size="sm" onClick={() => setQuestionsFor(c.id)}>
                      Questions
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setEditing(c)}>
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setCategoryArchived(c.id, !c.archived).catch(logError("archive category"))
                      }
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
              <Button variant="outline" size="sm" onClick={exportJson}>
                Export JSON
              </Button>
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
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
    if (!name.trim()) return;
    try {
      if (category) await renameCategory(category.id, name);
      else await addCategory(name);
      onClose();
    } catch (error) {
      logError("save category")(error);
    }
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
    if (!text.trim()) return;
    try {
      await addQuestion(category.id, text);
      setText("");
    } catch (error) {
      logError("add question")(error);
    }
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
                    updateQuestion(q.id, {
                      goodAnswer: q.goodAnswer === "yes" ? "no" : "yes",
                    }).catch(logError("update question"))
                  }
                >
                  Good: {q.goodAnswer === "yes" ? "Yes" : "No"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateQuestion(q.id, { active: !q.active }).catch(
                      logError("update question")
                    )
                  }
                >
                  {q.active ? "Hide" : "Show"}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (window.confirm("Delete this question? Past answers are kept.")) {
                      deleteQuestion(q.id).catch(logError("delete question"));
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
