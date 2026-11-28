import * as React from "react"
import { cn } from "cn"

/**
 * A single metric: label, value, and a hint that states the denominator
 * (e.g. "18 of 25 scored") so a percentage is never ambiguous.
 */
function Stat({
  label,
  value,
  hint,
  size = "default",
  className,
  children,
}: {
  label: React.ReactNode
  value: React.ReactNode
  hint?: React.ReactNode
  size?: "default" | "sm"
  className?: string
  /** Extra visual below the value, e.g. a <Progress>. */
  children?: React.ReactNode
}) {
  return (
    <div data-slot="stat" className={cn("flex flex-col gap-1", className)}>
      <p className="type-label text-muted-foreground">{label}</p>
      <p className={size === "default" ? "type-metric" : "type-metric-sm"}>{value}</p>
      {children && <div className="mt-1">{children}</div>}
      {hint && <p className="type-caption text-muted-foreground">{hint}</p>}
    </div>
  )
}

export { Stat }
