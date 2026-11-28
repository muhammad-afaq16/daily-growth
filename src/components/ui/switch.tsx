"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

/** On/off toggle. Give it an accessible name via aria-label or aria-labelledby. */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-input p-0.5 transition-colors outline-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        "data-checked:bg-primary disabled:cursor-not-allowed disabled:opacity-50",
        // Larger touch target without changing the visual size.
        "after:absolute after:-inset-x-1 after:-inset-y-2.5",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-card shadow-sm ring-1 ring-black/5 transition-transform duration-150 data-checked:translate-x-4" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
