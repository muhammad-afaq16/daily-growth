import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"
import { fieldClassName } from "@/components/ui/input"

/**
 * Styled native <select>: the platform picker is the most comfortable
 * option on phones and fully accessible with no extra code.
 */
function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select
        data-slot="native-select"
        className={cn(fieldClassName, "h-10 cursor-pointer appearance-none pr-9 pl-3 sm:h-9")}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </div>
  )
}

export { NativeSelect }
