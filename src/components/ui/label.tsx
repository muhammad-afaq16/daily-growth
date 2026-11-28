import * as React from "react"
import { cn } from "cn"

/**
 * Form label. Mark the minority case: if most fields are optional, mark the
 * required ones, and vice versa.
 */
function Label({
  className,
  children,
  required,
  optional,
  ...props
}: React.ComponentProps<"label"> & { required?: boolean; optional?: boolean }) {
  return (
    <label
      data-slot="label"
      className={cn("inline-flex items-baseline gap-1.5 type-label text-foreground", className)}
      {...props}
    >
      {children}
      {required && (
        <span className="text-destructive" aria-hidden>
          *
        </span>
      )}
      {required && <span className="sr-only">(required)</span>}
      {optional && <span className="type-caption text-muted-foreground">Optional</span>}
    </label>
  )
}

export { Label }
