import * as React from "react"
import { cn } from "cn"

/**
 * Page-level layout primitives. Every route renders:
 *   <Page><PageHeader …/> <Section …/> …</Page>
 * so widths, padding and vertical rhythm are identical everywhere.
 */

function Page({
  className,
  width = "content",
  ...props
}: React.ComponentProps<"div"> & { width?: "content" | "reading" }) {
  return (
    <div
      data-slot="page"
      className={cn(
        "mx-auto flex w-full flex-col gap-6 px-4 py-6 sm:px-6 lg:gap-8 lg:px-8 lg:py-8",
        width === "content" ? "max-w-content" : "max-w-reading",
        className
      )}
      {...props}
    />
  )
}

function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  /** Small context line above the title, e.g. the date. */
  eyebrow?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <header
      data-slot="page-header"
      className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}
    >
      <div className="flex min-w-0 flex-col gap-1">
        {eyebrow && <p className="type-overline text-muted-foreground">{eyebrow}</p>}
        <h1 className="type-page-title">{title}</h1>
        {description && <p className="max-w-prose text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

function Section({
  title,
  description,
  action,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  const id = React.useId()
  return (
    <section
      data-slot="section"
      aria-labelledby={title ? id : undefined}
      className={cn("flex flex-col gap-3", className)}
      {...props}
    >
      {(title || action) && (
        <div className="flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            {title && (
              <h2 id={id} className="type-section-title">
                {title}
              </h2>
            )}
            {description && <p className="text-muted-foreground">{description}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export { Page, PageHeader, Section }
