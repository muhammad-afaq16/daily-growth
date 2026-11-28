import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "cn"

/**
 * Shown instead of a blank area: says what's missing and what to do next.
 * Encouraging, never guilt-inducing.
 */
function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  size = "default",
}: {
  icon?: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  size?: "default" | "sm"
}) {
  return (
    <div
      data-slot="empty-state"
      className={cn(
        "flex flex-col items-center text-center",
        size === "default" ? "gap-3 px-6 py-12" : "gap-2 px-4 py-6",
        className
      )}
    >
      {Icon && (
        <div
          className={cn(
            "flex items-center justify-center rounded-xl bg-accent text-accent-foreground",
            size === "default" ? "size-11" : "size-9"
          )}
        >
          <Icon className={size === "default" ? "size-5" : "size-4"} aria-hidden />
        </div>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <p className="type-card-title">{title}</p>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export { EmptyState }
