import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react"
import { cn } from "cn"

const alertVariants = cva(
  "flex gap-3 rounded-lg px-3.5 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0",
  {
    variants: {
      tone: {
        info: "bg-info-soft text-foreground [&>svg]:text-info",
        success: "bg-success-soft text-foreground [&>svg]:text-success",
        warning: "bg-warning-soft text-foreground [&>svg]:text-warning",
        destructive: "bg-destructive-soft text-foreground [&>svg]:text-destructive",
      },
    },
    defaultVariants: { tone: "info" },
  }
)

const ICONS: Record<NonNullable<VariantProps<typeof alertVariants>["tone"]>, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  destructive: CircleAlert,
}

/**
 * Inline message for errors, warnings and confirmations. Icon + text, so
 * the meaning never depends on colour. Pass role="alert" for errors that
 * appear in response to an action.
 */
function Alert({
  className,
  tone = "info",
  title,
  children,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> &
  VariantProps<typeof alertVariants> & { title?: React.ReactNode }) {
  const Icon = ICONS[tone ?? "info"]
  return (
    <div data-slot="alert" className={cn(alertVariants({ tone }), className)} {...props}>
      <Icon aria-hidden />
      <div className="flex min-w-0 flex-col gap-0.5">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  )
}

export { Alert }
