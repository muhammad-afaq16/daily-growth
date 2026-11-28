"use client"

import type { ReactElement, ReactNode } from "react"
import { Menu } from "@base-ui/react/menu"
import { cn } from "cn"

/**
 * Accessible action menu (arrow keys, typeahead, Escape, focus return).
 * `trigger` must be a single button element, e.g. an icon <Button>.
 */
function DropdownMenu({
  trigger,
  children,
  align = "end",
}: {
  trigger: ReactElement
  children: ReactNode
  align?: "start" | "center" | "end"
}) {
  return (
    <Menu.Root>
      <Menu.Trigger render={trigger} />
      <Menu.Portal>
        <Menu.Positioner align={align} sideOffset={4} className="z-50 outline-none">
          <Menu.Popup className="min-w-44 rounded-lg bg-popover p-1 text-sm text-popover-foreground shadow-lg ring-1 ring-border outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0">
            {children}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function DropdownMenuItem({
  className,
  destructive = false,
  ...props
}: Menu.Item.Props & { destructive?: boolean }) {
  return (
    <Menu.Item
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 outline-none select-none [&_svg]:size-4 [&_svg]:shrink-0",
        "data-highlighted:bg-muted data-disabled:pointer-events-none data-disabled:opacity-50",
        destructive ? "text-destructive data-highlighted:bg-destructive-soft" : "[&_svg]:text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function DropdownMenuSeparator() {
  return <Menu.Separator className="my-1 h-px bg-border" />
}

export { DropdownMenu, DropdownMenuItem, DropdownMenuSeparator }
