"use client";

import { useId, useState, type FormEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  EllipsisVertical,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { Category, Question } from "@/types";
import { useData } from "@/hooks/use-data";
import { useSaveQueue } from "@/hooks/use-save-queue";
import { deleteCategory, moveCategory, setCategoryArchived } from "@/lib/db/categories";
import { addQuestion, deleteQuestion, getQuestionBank, moveQuestion, updateQuestion } from "@/lib/db/questions";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { CategoryDialog, QuestionDialog } from "./dialogs";

type Filter = "all" | "active" | "inactive";
type Confirm = { kind: "question"; question: Question } | { kind: "category"; category: Category } | null;

/** Manage which questions are asked, their wording, order and categories. */
export function QuestionBank() {
  const data = useData(["question-bank"], getQuestionBank);
  const save = useSaveQueue();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Question | null>(null);
  const [categoryDialog, setCategoryDialog] = useState<Category | "new" | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  if (!data) return <Skeleton className="h-96 w-full rounded-xl" />;
  const { categories, questions } = data;

  const needle = query.trim().toLowerCase();
  const filtering = needle !== "" || filter !== "all";
  const matches = (q: Question) =>
    (filter === "all" || (filter === "active") === q.active) &&
    (!needle || q.text.toLowerCase().includes(needle));

  const groups = categories
    .map((category) => {
      const all = questions.filter((q) => q.categoryId === category.id).sort((a, b) => a.order - b.order);
      return { category, all, shown: all.filter(matches) };
    })
    .filter((g) => !filtering || g.shown.length > 0);

  const totalActive = questions.filter((q) => q.active && !categories.find((c) => c.id === q.categoryId)?.archived).length;

  function toggleOpen(id: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{totalActive}</span> of{" "}
          <span className="tabular-nums">{questions.length}</span> questions asked each night, across{" "}
          {categories.length} categories.
        </p>
        <Button variant="outline" size="sm" onClick={() => setCategoryDialog("new")}>
          <FolderPlus aria-hidden /> New category
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions"
            aria-label="Search questions"
            className="pl-9"
          />
        </div>
        <div role="group" aria-label="Show" className="inline-flex rounded-lg bg-muted p-1">
          {(["all", "active", "inactive"] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "outline" : "ghost"}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn("flex-1 capitalize sm:flex-none", filter === value && "shadow-xs")}
            >
              {value}
            </Button>
          ))}
        </div>
      </div>

      {save.status === "error" && save.error && (
        <Alert tone="destructive" title="That change wasn't saved" role="alert">
          {save.error.message}
        </Alert>
      )}

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            size="sm"
            icon={Search}
            title={categories.length === 0 ? "No categories yet" : "No matching questions"}
            description={
              categories.length === 0
                ? "Create a category to start building your checklist."
                : "Try a different search or filter."
            }
          />
        </Card>
      ) : (
        groups.map(({ category, all, shown }, index) => (
          <CategoryCard
            key={category.id}
            category={category}
            questions={shown}
            activeCount={all.filter((q) => q.active).length}
            total={all.length}
            open={filtering || open.has(category.id)}
            isFirst={index === 0}
            isLast={index === groups.length - 1}
            canAdd={!filtering}
            onToggle={() => toggleOpen(category.id)}
            run={save.run}
            onEdit={setEditing}
            onRename={() => setCategoryDialog(category)}
            onDeleteQuestion={(question) => setConfirm({ kind: "question", question })}
            onDeleteCategory={() => setConfirm({ kind: "category", category })}
          />
        ))
      )}

      {editing && (
        <QuestionDialog key={editing.id} question={editing} categories={categories} onClose={() => setEditing(null)} />
      )}
      {categoryDialog && (
        <CategoryDialog
          category={categoryDialog === "new" ? null : categoryDialog}
          onClose={() => setCategoryDialog(null)}
        />
      )}
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(next) => !next && setConfirm(null)}
        tone="destructive"
        title={confirm?.kind === "category" ? "Delete this category?" : "Delete this question?"}
        description={
          confirm?.kind === "category"
            ? `“${confirm.category.name}” will be removed. Past answers keep their category name in your history.`
            : confirm?.kind === "question"
              ? `“${confirm.question.text}” will be removed from your checklist and question bank. Past answers stay in your history. To keep it for later, turn it off instead.`
              : undefined
        }
        confirmLabel={confirm?.kind === "category" ? "Delete category" : "Delete question"}
        onConfirm={async () => {
          if (confirm?.kind === "category") await deleteCategory(confirm.category.id);
          if (confirm?.kind === "question") await deleteQuestion(confirm.question.id);
        }}
      />
    </div>
  );
}

function CategoryCard({
  category,
  questions,
  activeCount,
  total,
  open,
  isFirst,
  isLast,
  canAdd,
  onToggle,
  run,
  onEdit,
  onRename,
  onDeleteQuestion,
  onDeleteCategory,
}: {
  category: Category;
  questions: Question[];
  activeCount: number;
  total: number;
  open: boolean;
  isFirst: boolean;
  isLast: boolean;
  canAdd: boolean;
  onToggle: () => void;
  run: (operation: () => Promise<void>) => void;
  onEdit: (question: Question) => void;
  onRename: () => void;
  onDeleteQuestion: (question: Question) => void;
  onDeleteCategory: () => void;
}) {
  const panelId = useId();
  return (
    <Card className={cn("gap-0 py-0", category.archived && "bg-muted/40")}>
      <div className="flex items-center gap-1 pr-2">
        <h3 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={onToggle}
            className="flex w-full cursor-pointer items-center gap-3 px-4 py-3.5 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
          >
            <ChevronDown
              className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
              aria-hidden
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="truncate type-card-title">{category.name}</span>
              {category.archived && <Badge tone="outline">Archived</Badge>}
            </span>
            <span className="shrink-0 type-caption text-muted-foreground tabular-nums">
              {activeCount} of {total} active
            </span>
          </button>
        </h3>
        <DropdownMenu
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${category.name}`}>
              <EllipsisVertical />
            </Button>
          }
        >
          <DropdownMenuItem onClick={onRename}>
            <Pencil /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isFirst} onClick={() => run(() => moveCategory(category.id, -1))}>
            <ArrowUp /> Move up
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isLast} onClick={() => run(() => moveCategory(category.id, 1))}>
            <ArrowDown /> Move down
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => run(() => setCategoryArchived(category.id, !category.archived))}>
            {category.archived ? <ArchiveRestore /> : <Archive />}
            {category.archived ? "Restore to checklist" : "Archive (hide from checklist)"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive disabled={total > 0} onClick={onDeleteCategory}>
            <Trash2 /> {total > 0 ? "Delete (empty it first)" : "Delete category"}
          </DropdownMenuItem>
        </DropdownMenu>
      </div>

      <div id={panelId} hidden={!open} className="border-t">
        {category.archived && (
          <p className="px-4 pt-3 type-caption text-muted-foreground sm:px-5">
            Archived: these questions aren&apos;t asked until you restore the category.
          </p>
        )}
        {questions.length > 0 && (
          <ul className="divide-y px-4 sm:px-5">
            {questions.map((question, i) => (
              <QuestionRow
                key={question.id}
                question={question}
                isFirst={i === 0}
                isLast={i === questions.length - 1}
                reorderable={canAdd}
                run={run}
                onEdit={() => onEdit(question)}
                onDelete={() => onDeleteQuestion(question)}
              />
            ))}
          </ul>
        )}
        {canAdd && <AddQuestionForm category={category} run={run} />}
      </div>
    </Card>
  );
}

function QuestionRow({
  question,
  isFirst,
  isLast,
  reorderable,
  run,
  onEdit,
  onDelete,
}: {
  question: Question;
  isFirst: boolean;
  isLast: boolean;
  reorderable: boolean;
  run: (operation: () => Promise<void>) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const textId = `question-${question.id}`;
  return (
    <li className="flex items-center gap-3 py-3">
      <Switch
        checked={question.active}
        onCheckedChange={(active) => run(() => updateQuestion(question.id, { active }))}
        aria-labelledby={textId}
        aria-describedby={`${textId}-state`}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span id={textId} className={cn(!question.active && "text-muted-foreground")}>
          {question.text}
        </span>
        <span id={`${textId}-state`} className="type-caption text-muted-foreground">
          {question.active ? "Asked each night" : "Not asked"}
          {question.goodAnswer === "no" && " · good answer: No"}
        </span>
      </div>
      <Tooltip content="Edit question">
        <Button variant="ghost" size="icon-sm" aria-label={`Edit: ${question.text}`} onClick={onEdit}>
          <Pencil />
        </Button>
      </Tooltip>
      <DropdownMenu
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`More actions: ${question.text}`}>
            <EllipsisVertical />
          </Button>
        }
      >
        <DropdownMenuItem disabled={!reorderable || isFirst} onClick={() => run(() => moveQuestion(question.id, -1))}>
          <ArrowUp /> Move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!reorderable || isLast} onClick={() => run(() => moveQuestion(question.id, 1))}>
          <ArrowDown /> Move down
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onClick={onDelete}>
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenu>
    </li>
  );
}

function AddQuestionForm({
  category,
  run,
}: {
  category: Category;
  run: (operation: () => Promise<void>) => void;
}) {
  const [text, setText] = useState("");
  const inputId = useId();
  function submit(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    run(async () => {
      await addQuestion(category.id, value);
      setText("");
    });
  }
  return (
    <form onSubmit={submit} className="flex gap-2 border-t bg-muted/30 px-4 py-3 sm:px-5">
      <label htmlFor={inputId} className="sr-only">
        New question in {category.name}
      </label>
      <Input
        id={inputId}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add a question, e.g. “Did I…?”"
      />
      <Button type="submit" variant="outline" disabled={!text.trim()} className="shrink-0">
        <Plus aria-hidden /> Add
      </Button>
    </form>
  );
}
