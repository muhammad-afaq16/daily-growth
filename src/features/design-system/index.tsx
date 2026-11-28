"use client";

import { useState } from "react";
import { BookOpen, Inbox, Plus, Trash2 } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import type { ThemePreference } from "@/lib/theme";
import { Page, PageHeader, Section } from "@/components/layout/page";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Stat } from "@/components/ui/stat";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip } from "@/components/ui/tooltip";

const COLOR_GROUPS: { title: string; tokens: string[] }[] = [
  { title: "Surfaces", tokens: ["background", "card", "popover", "muted", "secondary", "accent", "sidebar"] },
  { title: "Text", tokens: ["foreground", "muted-foreground", "accent-foreground", "sidebar-foreground"] },
  { title: "Brand & lines", tokens: ["primary", "primary-foreground", "border", "input", "ring", "sidebar-accent"] },
  {
    title: "Status",
    tokens: [
      "success", "success-soft", "warning", "warning-soft",
      "info", "info-soft", "destructive", "destructive-soft",
    ],
  },
  { title: "Charts (fixed order)", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
];

const TYPE_SCALE = [
  ["type-page-title", "Page title", "24 / 32 · 600"],
  ["type-section-title", "Section title", "17 / 24 · 600"],
  ["type-card-title", "Card title", "15 / 22 · 600"],
  ["type-body", "Body — question text and reflections read comfortably at this size.", "15 / 24"],
  ["type-body-sm", "Body small — default UI text, descriptions and lists.", "14 / 20"],
  ["type-label", "Label", "14 / 20 · 500"],
  ["type-caption", "Caption — metadata, timestamps, hints", "12 / 16"],
  ["type-overline", "Overline · Saturday 28 November", "11 / 16 · 600 · caps"],
  ["type-metric", "72%", "32 / 40 · 600 · tabular"],
  ["type-metric-sm", "18 / 28", "20 / 28 · 600 · tabular"],
] as const;

const THEME_OPTIONS: ThemePreference[] = ["light", "dark", "system"];

export default function DesignSystemFeature() {
  const { preference, setPreference } = useTheme();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <Page className="px-0 py-0 sm:px-0 lg:px-0 lg:py-0">
      <PageHeader
        eyebrow="Internal reference"
        title="Design system"
        description="Tokens and components for My Daily Growth. Every screen is built from these; change a token and the whole app follows."
        actions={
          <div role="group" aria-label="Theme" className="inline-flex rounded-lg bg-muted p-0.5">
            {THEME_OPTIONS.map((option) => (
              <Button
                key={option}
                size="sm"
                variant={preference === option ? "outline" : "ghost"}
                aria-pressed={preference === option}
                onClick={() => setPreference(option)}
                className="capitalize"
              >
                {option}
              </Button>
            ))}
          </div>
        }
      />

      <Section title="Colour" description="Warm paper neutrals with a deep emerald accent. All text pairs meet WCAG AA in both themes.">
        <div className="grid gap-6 md:grid-cols-2">
          {COLOR_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-2">
              <p className="type-overline text-muted-foreground">{group.title}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {group.tokens.map((token) => (
                  <div key={token} className="flex flex-col gap-1.5">
                    <div
                      className="h-12 rounded-lg ring-1 ring-border ring-inset"
                      style={{ background: `var(--${token})` }}
                    />
                    <code className="type-caption text-muted-foreground">{token}</code>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Typography" description="Geist Sans. Size, weight and line height come from type-* utilities; colour is applied separately.">
        <Card>
          <CardContent className="flex flex-col divide-y">
            {TYPE_SCALE.map(([cls, sample, spec]) => (
              <div key={cls} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:gap-6">
                <code className="w-40 shrink-0 type-caption text-muted-foreground">{cls}</code>
                <p className={`${cls} min-w-0 flex-1`}>{sample}</p>
                <span className="type-caption text-muted-foreground">{spec}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </Section>

      <Section title="Buttons" description="One primary action per area. Icon-only buttons always have an aria-label and a tooltip.">
        <Card>
          <CardContent className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button>Primary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">
                <Trash2 /> Delete
              </Button>
              <Button variant="destructive-solid">Delete permanently</Button>
              <Button variant="link">Link</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="xs">Extra small</Button>
              <Button size="sm">Small</Button>
              <Button>Default</Button>
              <Button size="lg">Large</Button>
              <Tooltip content="Add question">
                <Button size="icon-sm" variant="outline" aria-label="Add question">
                  <Plus />
                </Button>
              </Tooltip>
              <Tooltip content="Add question">
                <Button size="icon" variant="outline" aria-label="Add question">
                  <Plus />
                </Button>
              </Tooltip>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled>Disabled</Button>
              <Button disabled aria-busy>
                <Spinner /> Saving…
              </Button>
            </div>
          </CardContent>
        </Card>
      </Section>

      <Section title="Forms">
        <Card>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ds-name" required>
                Category name
              </Label>
              <Input id="ds-name" placeholder="e.g. Quran Study" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ds-error" required>
                Question
              </Label>
              <Input id="ds-error" aria-invalid aria-describedby="ds-error-msg" defaultValue="" />
              <p id="ds-error-msg" className="type-caption text-destructive">
                Question text is required.
              </p>
            </div>
            <div className="flex flex-col gap-1.5 md:col-span-2">
              <Label htmlFor="ds-notes" optional>
                Lessons learned
              </Label>
              <Textarea id="ds-notes" placeholder="What did I learn today?" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ds-disabled">Disabled</Label>
              <Input id="ds-disabled" disabled defaultValue="Not editable" />
            </div>
          </CardContent>
        </Card>
      </Section>

      <Section title="Status & feedback" description="Status is always icon + text, never colour alone.">
        <div className="flex flex-wrap gap-2">
          <Badge>Neutral</Badge>
          <Badge tone="primary">Active</Badge>
          <Badge tone="success">Done</Badge>
          <Badge tone="warning">Needs attention</Badge>
          <Badge tone="info">New</Badge>
          <Badge tone="destructive">Error</Badge>
          <Badge tone="outline">Archived</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Alert tone="info" title="Your data stays on this device">
            Export a backup regularly from Settings.
          </Alert>
          <Alert tone="success" title="Backup imported">
            76 questions and 12 days of answers restored.
          </Alert>
          <Alert tone="warning" title="Checklist incomplete">
            6 questions are still unanswered for today.
          </Alert>
          <Alert tone="destructive" title="Couldn't save your answer">
            Please try again. Nothing was lost.
          </Alert>
        </div>
      </Section>

      <Section title="Metrics & progress" description="Every percentage states its denominator.">
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardContent>
              <Stat label="Today's score" value="72%" hint="18 good of 25 scored · N/A excluded">
                <Progress value={72} aria-label="Today's score" />
              </Stat>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <Stat label="Answered" value="25 / 28" hint="3 left">
                <Progress value={89} tone="info" aria-label="Checklist completion" />
              </Stat>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-3">
              {(["primary", "success", "warning", "neutral"] as const).map((tone, i) => (
                <Progress key={tone} value={80 - i * 18} tone={tone} aria-label={`${tone} example`} />
              ))}
            </CardContent>
          </Card>
        </div>
      </Section>

      <Section title="Cards, tabs & dialogs">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Card title</CardTitle>
              <CardDescription>Cards separate by surface tone and a hairline, not shadows.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="week">
                <TabsList>
                  <TabsTrigger value="week">Week</TabsTrigger>
                  <TabsTrigger value="month">Month</TabsTrigger>
                  <TabsTrigger value="all">All time</TabsTrigger>
                </TabsList>
                <TabsContent value="week" className="pt-2 text-muted-foreground">Week view</TabsContent>
                <TabsContent value="month" className="pt-2 text-muted-foreground">Month view</TabsContent>
                <TabsContent value="all" className="pt-2 text-muted-foreground">All-time view</TabsContent>
              </Tabs>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(true)}>
                Open dialog
              </Button>
              <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
                Confirm a delete
              </Button>
            </CardContent>
          </Card>
        </div>
      </Section>

      <Section title="Empty & loading states">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <EmptyState
              icon={BookOpen}
              title="No reflection yet"
              description="Take two minutes to note one thing that went well and one thing to improve."
              action={<Button size="sm">Write reflection</Button>}
            />
          </Card>
          <Card>
            <CardContent className="flex flex-col gap-3" aria-busy aria-label="Loading">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-9 w-1/2" />
              <Skeleton className="h-1.5 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
          <Card className="md:col-span-2">
            <EmptyState
              size="sm"
              icon={Inbox}
              title="No records for this day"
              description="Nothing was recorded on 14 November."
            />
          </Card>
        </div>
      </Section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit category</DialogTitle>
            <DialogDescription>Past answers keep the name they were recorded with.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ds-dialog-name">Name</Label>
            <Input id="ds-dialog-name" defaultValue="Deen & Salah" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setDialogOpen(false)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="destructive"
        title="Delete this question?"
        description="It will be removed from your checklist. Past answers are kept in your history."
        confirmLabel="Delete question"
        onConfirm={() => new Promise((resolve) => setTimeout(resolve, 600))}
      />
    </Page>
  );
}
