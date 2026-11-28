"use client";

import { useEffect, useRef, useState } from "react";
import { differenceInCalendarDays, format } from "date-fns";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, HardDrive, RotateCcw, ShieldCheck, ShieldAlert, Upload } from "lucide-react";
import { useLogicalToday } from "@/hooks/use-logical-today";
import { parseDateKey, toDateKey } from "@/lib/dates";
import {
  backupFileName,
  createBackup,
  getDataSummary,
  parseBackup,
  resetAllData,
  restoreBackup,
  summarizeBackup,
  type Backup,
  type DataSummary,
} from "@/lib/db/backup";
import { getSettings, markExported } from "@/lib/db/settings";
import {
  downloadJson,
  formatBytes,
  getStorageStatus,
  requestPersistentStorage,
  type StorageStatus,
} from "@/lib/browser-storage";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/errors";

const STALE_BACKUP_DAYS = 14;

type Message = { tone: "success" | "destructive" | "info"; title: string; body?: string } | null;

/** Downloads a copy of everything currently stored (used before replacing data). */
async function downloadSafetyCopy() {
  downloadJson(await createBackup(), backupFileName(toDateKey(new Date()), "safety-copy"));
}

export function DataSection() {
  const settings = useLiveQuery(getSettings, []);
  const summary = useLiveQuery(getDataSummary, []);
  const today = useLogicalToday();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<Message>(null);
  const [pendingImport, setPendingImport] = useState<{ backup: Backup; fileName: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  async function exportBackup() {
    try {
      const backup = await createBackup();
      downloadJson(backup, backupFileName(toDateKey(new Date())));
      await markExported();
      setMessage({ tone: "success", title: "Backup downloaded", body: "Keep it somewhere safe, like cloud storage or another device." });
    } catch (e) {
      setMessage({ tone: "destructive", title: "Export failed", body: errorMessage(e) });
    }
  }

  async function chooseFile(file: File) {
    setMessage(null);
    try {
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        throw new Error("This file isn't valid JSON. Choose a backup exported from this app.");
      }
      setPendingImport({ backup: parseBackup(raw), fileName: file.name });
    } catch (e) {
      setMessage({ tone: "destructive", title: "Can't import this file", body: errorMessage(e) });
    }
  }

  const lastExportedAt = settings?.lastExportedAt ?? null;
  const hasData = !!summary && (summary.answers > 0 || summary.reflections > 0);
  // Whole days since the last export, measured against the app's "today".
  const daysSince =
    today && lastExportedAt !== null ? differenceInCalendarDays(parseDateKey(today), lastExportedAt) : null;
  const stale = hasData && (lastExportedAt === null || (daysSince !== null && daysSince > STALE_BACKUP_DAYS));
  const ago =
    daysSince === null ? "" : daysSince <= 0 ? "today" : daysSince === 1 ? "yesterday" : `${daysSince} days ago`;

  return (
    <div className="flex flex-col gap-4">
      {message && (
        <Alert tone={message.tone} title={message.title} role={message.tone === "destructive" ? "alert" : "status"}>
          {message.body}
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle as="h3">Backup &amp; restore</CardTitle>
          <CardDescription>
            Your data lives only in this browser. A backup file is the only way to move it or recover it.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p>
            {lastExportedAt === null
              ? "You haven't exported a backup yet."
              : `Last backup: ${ago ? `${ago} ` : ""}(${format(lastExportedAt, "d MMM yyyy")}).`}
          </p>
          {stale && (
            <Alert tone="warning" title="Time for a backup">
              Export a copy now and then so your journal is safe even if this browser&apos;s data is cleared.
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex-wrap">
          <Button onClick={exportBackup}>
            <Download aria-hidden /> Export backup
          </Button>
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload aria-hidden /> Import backup…
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void chooseFile(file);
              e.target.value = "";
            }}
          />
        </CardFooter>
      </Card>

      <StorageCard summary={summary} />

      <Card className="ring-destructive/30">
        <CardHeader>
          <CardTitle as="h3">Start over</CardTitle>
          <CardDescription>
            Erase every answer and reflection and restore the original question bank. A safety copy downloads
            first.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button variant="destructive" onClick={() => setConfirmReset(true)}>
            <RotateCcw aria-hidden /> Erase all data…
          </Button>
        </CardFooter>
      </Card>

      <ConfirmDialog
        open={pendingImport !== null}
        onOpenChange={(next) => !next && setPendingImport(null)}
        tone="destructive"
        title="Replace all data with this backup?"
        description={
          pendingImport && (
            <ImportPreview incoming={summarizeBackup(pendingImport.backup)} current={summary} fileName={pendingImport.fileName} />
          )
        }
        confirmLabel="Download safety copy & import"
        onConfirm={async () => {
          if (!pendingImport) return;
          await downloadSafetyCopy();
          await restoreBackup(pendingImport.backup);
          setPendingImport(null);
          setMessage({
            tone: "success",
            title: "Backup imported",
            body: "A safety copy of your previous data was downloaded first.",
          });
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        tone="destructive"
        title="Erase all data?"
        description="All answers, reflections and question changes will be permanently deleted from this device, and the original question bank restored. A safety copy downloads first, so you can import it again if you change your mind."
        confirmLabel="Download safety copy & erase"
        onConfirm={async () => {
          await downloadSafetyCopy();
          await resetAllData();
          setMessage({ tone: "info", title: "All data erased", body: "You're starting fresh. The safety copy is in your downloads." });
        }}
      />
    </div>
  );
}

function ImportPreview({
  incoming,
  current,
  fileName,
}: {
  incoming: DataSummary;
  current: DataSummary | undefined;
  fileName: string;
}) {
  const rows: [string, (s: DataSummary) => string | number][] = [
    ["Categories", (s) => s.categories],
    ["Questions (active)", (s) => `${s.questions} (${s.activeQuestions})`],
    ["Answers", (s) => `${s.answers} on ${s.answeredDays} days`],
    ["Reflections", (s) => s.reflections],
    ["Date range", (s) => (s.firstDate ? `${s.firstDate} → ${s.lastDate}` : "—")],
  ];
  return (
    <span className="flex flex-col gap-3">
      <span>
        Everything on this device will be replaced by <span className="font-medium text-foreground">{fileName}</span>.
        A safety copy of your current data downloads first.
      </span>
      <span className="block overflow-hidden rounded-lg ring-1 ring-border">
        <table className="w-full text-sm">
          <thead className="bg-muted">
            <tr>
              <th scope="col" className="px-3 py-1.5 text-left type-caption font-medium"> </th>
              <th scope="col" className="px-3 py-1.5 text-left type-caption font-medium">Backup</th>
              <th scope="col" className="px-3 py-1.5 text-left type-caption font-medium">Now</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" className="px-3 py-1.5 text-left font-normal text-muted-foreground">{label}</th>
                <td className="px-3 py-1.5 text-foreground tabular-nums">{value(incoming)}</td>
                <td className="px-3 py-1.5 tabular-nums">{current ? value(current) : "…"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </span>
    </span>
  );
}

function StorageCard({ summary }: { summary: DataSummary | undefined }) {
  const [status, setStatus] = useState<StorageStatus | null>(null);
  const [requested, setRequested] = useState<"granted" | "denied" | null>(null);
  // Load once, and refresh when the amount of data changes.
  const storageKey = summary ? `${summary.answers}-${summary.reflections}` : "";
  useEffect(() => {
    let cancelled = false;
    void getStorageStatus().then((next) => {
      if (!cancelled) setStatus(next);
    });
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  async function protect() {
    const granted = await requestPersistentStorage();
    setRequested(granted ? "granted" : "denied");
    setStatus(await getStorageStatus());
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3" className="flex items-center gap-2">
          <HardDrive className="size-4 text-muted-foreground" aria-hidden /> Storage on this device
        </CardTitle>
        <CardDescription>
          {summary
            ? `${summary.answers} answers on ${summary.answeredDays} days · ${summary.reflections} reflections · ${summary.questions} questions`
            : " "}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!status ? (
          <Skeleton className="h-12 w-full" />
        ) : !status.supported ? (
          <p className="text-muted-foreground">This browser doesn&apos;t report storage details. Keep regular backups.</p>
        ) : (
          <>
            {status.usage !== null && (
              <p>
                Using <span className="font-medium">{formatBytes(status.usage)}</span>
                {status.quota !== null && <span className="text-muted-foreground"> of {formatBytes(status.quota)} available</span>}
              </p>
            )}
            {status.persisted ? (
              <div className="flex items-start gap-2">
                <Badge tone="success">
                  <ShieldCheck aria-hidden /> Protected
                </Badge>
                <span className="text-muted-foreground">The browser won&apos;t clear your data automatically.</span>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex items-start gap-2">
                  <Badge tone="warning">
                    <ShieldAlert aria-hidden /> Not protected
                  </Badge>
                  <span className="text-muted-foreground">
                    If your device runs low on space, the browser may clear this site&apos;s data.
                  </span>
                </div>
                <Button variant="outline" size="sm" className="w-fit" onClick={protect}>
                  <ShieldCheck aria-hidden /> Protect my data
                </Button>
                {requested === "denied" && (
                  <p role="status" className="type-caption text-muted-foreground">
                    The browser declined for now. Browsers usually grant this once the app is bookmarked or
                    installed and used regularly. Until then, export backups.
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
