"use client";

import { useId, useState, type FormEvent } from "react";
import type { Category, GoodAnswer, Question } from "@/types";
import { MAX_CATEGORY_NAME_LENGTH, addCategory, renameCategory } from "@/lib/db/categories";
import { MAX_QUESTION_LENGTH, updateQuestion } from "@/lib/db/questions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

function useSubmit(action: () => Promise<void>, onDone: () => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return { pending, error, submit };
}

function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="type-caption text-destructive">
      {message}
    </p>
  );
}

/** Create (category = null) or rename a category. */
export function CategoryDialog({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const errorId = useId();
  const { pending, error, submit } = useSubmit(
    () => (category ? renameCategory(category.id, name) : addCategory(name).then(() => undefined)),
    onClose
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Rename category" : "New category"}</DialogTitle>
          <DialogDescription>
            {category
              ? "Past answers keep the name they were recorded with."
              : "Group related questions, e.g. “Quran Study”."}
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-5" onSubmit={submit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="category-name" required>
              Name
            </Label>
            <Input
              id="category-name"
              autoFocus
              value={name}
              maxLength={MAX_CATEGORY_NAME_LENGTH}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => setName(e.target.value)}
            />
            <FieldError id={errorId} message={error} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <Spinner />}
              {category ? "Save" : "Create category"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Edit a question's text, category, good answer and whether it's asked. */
export function QuestionDialog({
  question,
  categories,
  onClose,
}: {
  question: Question;
  categories: Category[];
  onClose: () => void;
}) {
  const [text, setText] = useState(question.text);
  const [categoryId, setCategoryId] = useState(question.categoryId);
  const [goodAnswer, setGoodAnswer] = useState<GoodAnswer>(question.goodAnswer);
  const [active, setActive] = useState(question.active);
  const errorId = useId();
  const hintId = useId();
  const { pending, error, submit } = useSubmit(
    () => updateQuestion(question.id, { text, categoryId, goodAnswer, active }),
    onClose
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit question</DialogTitle>
          <DialogDescription>Changes apply from now on. Past answers keep the wording they were given with.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-5" onSubmit={submit}>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="question-text" required>
              Question
            </Label>
            <Textarea
              id="question-text"
              autoFocus
              value={text}
              maxLength={MAX_QUESTION_LENGTH}
              aria-invalid={!!error}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => setText(e.target.value)}
              className="min-h-20"
            />
            <FieldError id={errorId} message={error} />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="question-category">Category</Label>
            <NativeSelect id="question-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.archived ? " (archived)" : ""}
                </option>
              ))}
            </NativeSelect>
          </div>

          <fieldset className="flex flex-col gap-2" aria-describedby={hintId}>
            <legend className="type-label">Which answer is the good one?</legend>
            <p id={hintId} className="-mt-1 type-caption text-muted-foreground">
              For “Did I avoid…?” questions it&apos;s usually Yes. Choose No for questions like “Did I skip…?”.
            </p>
            <div className="flex gap-2">
              {(["yes", "no"] as const).map((value) => (
                <label
                  key={value}
                  className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 ring-1 ring-input has-checked:bg-accent has-checked:ring-primary has-focus-visible:outline-2 has-focus-visible:outline-ring"
                >
                  <input
                    type="radio"
                    name="good-answer"
                    value={value}
                    checked={goodAnswer === value}
                    onChange={() => setGoodAnswer(value)}
                    className="accent-(--primary)"
                  />
                  {value === "yes" ? "Yes" : "No"}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center justify-between gap-4 rounded-lg bg-muted/50 px-3.5 py-3">
            <div className="flex flex-col">
              <span id="question-active-label" className="type-label">
                Ask on my checklist
              </span>
              <span className="type-caption text-muted-foreground">Inactive questions stay in your question bank.</span>
            </div>
            <Switch checked={active} onCheckedChange={setActive} aria-labelledby="question-active-label" />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !text.trim()}>
              {pending && <Spinner />}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
