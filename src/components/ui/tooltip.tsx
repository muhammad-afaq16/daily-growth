"use client"

import type { ReactElement, ReactNode } from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { cn } from "cn"

type Side = NonNullable<TooltipPrimitive.Positioner.Props["side"]>

/** Mount once near the root so neighbouring tooltips open instantly. */
function TooltipProvider(props: TooltipPrimitive.Provider.Props) {
  return <TooltipPrimitive.Provider delay={400} closeDelay={0} {...props} />
}

/**
 * A short hint on hover/focus for icon-only buttons. It supplements, never
 * replaces, the trigger's `aria-label`.
 */
function Tooltip({
  content,
  side = "bottom",
  children,
  className,
}: {
  content: ReactNode
  side?: Side
  /** A single focusable element, e.g. an icon <Button>. */
  children: ReactElement
  className?: string
}) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger render={children} />
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner side={side} sideOffset={6} className="z-50">
          <TooltipPrimitive.Popup
            className={cn(
              "rounded-md bg-foreground px-2 py-1 type-caption font-medium text-background shadow-md data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0",
              className
            )}
          >
            {content}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

export { Tooltip, TooltipProvider }
