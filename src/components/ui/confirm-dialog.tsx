"use client"

import { useState, type ReactNode } from "react"
import { AlertDialog } from "@base-ui/react/alert-dialog"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { overlayClassName, popupClassName } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** "destructive" for delete/replace actions. */
  tone?: "default" | "destructive"
  /** May be async: the dialog stays open, shows progress, and reports errors. */
  onConfirm: () => void | Promise<void>
}

/**
 * Accessible confirmation (role="alertdialog", focus trapped, Escape and
 * Cancel close it). Replaces window.confirm().
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  onConfirm,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      await onConfirm()
      onOpenChange(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        if (!next) setError(null)
        onOpenChange(next)
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={overlayClassName} />
        <AlertDialog.Popup className={cn(popupClassName, "sm:max-w-sm")}>
          <div className="flex flex-col gap-1.5">
            <AlertDialog.Title className="type-section-title">{title}</AlertDialog.Title>
            {description && (
              // A <div> (not the default <p>) so rich content like tables is valid HTML.
              <AlertDialog.Description render={<div />} className="text-muted-foreground">
                {description}
              </AlertDialog.Description>
            )}
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive-soft px-3 py-2 text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Close render={<Button variant="outline" disabled={pending} />}>
              {cancelLabel}
            </AlertDialog.Close>
            <Button
              variant={tone === "destructive" ? "destructive-solid" : "default"}
              onClick={confirm}
              disabled={pending}
              aria-busy={pending}
            >
              {pending && <Spinner />}
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
