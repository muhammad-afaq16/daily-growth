"use client"

import { Progress as ProgressPrimitive } from "@base-ui/react/progress"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const indicatorVariants = cva("h-full rounded-full transition-[width] duration-300", {
  variants: {
    tone: {
      primary: "bg-primary",
      success: "bg-success",
      warning: "bg-warning",
      info: "bg-info",
      neutral: "bg-muted-foreground",
    },
  },
  defaultVariants: { tone: "primary" },
})

const trackVariants = cva(
  "relative flex w-full items-center overflow-x-hidden rounded-full bg-muted",
  {
    variants: {
      size: { sm: "h-1", default: "h-1.5", lg: "h-2.5" },
    },
    defaultVariants: { size: "default" },
  }
)

type ProgressProps = ProgressPrimitive.Root.Props &
  VariantProps<typeof indicatorVariants> &
  VariantProps<typeof trackVariants>

/**
 * Pass `aria-label` (or a <ProgressLabel> child) so screen readers know
 * what is being measured. Never the only carrier of meaning: show the
 * number in text next to it.
 */
function Progress({ className, children, value, tone, size, ...props }: ProgressProps) {
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
      {children}
      <ProgressTrack className={trackVariants({ size })}>
        <ProgressIndicator className={indicatorVariants({ tone })} />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      className={cn(trackVariants(), className)}
      data-slot="progress-track"
      {...props}
    />
  )
}

function ProgressIndicator({
  className,
  ...props
}: ProgressPrimitive.Indicator.Props) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      className={cn(indicatorVariants(), className)}
      {...props}
    />
  )
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      className={cn("type-label", className)}
      data-slot="progress-label"
      {...props}
    />
  )
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      className={cn("ml-auto type-caption text-muted-foreground tabular-nums", className)}
      data-slot="progress-value"
      {...props}
    />
  )
}

export {
  Progress,
  ProgressTrack,
  ProgressIndicator,
  ProgressLabel,
  ProgressValue,
}
