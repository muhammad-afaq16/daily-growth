import Link from "next/link";
import { Sprout } from "lucide-react";
import { cn } from "@/lib/utils";

export const APP_NAME = "My Daily Growth";

/** Logo mark + name. Use `nameClassName` to hide the name responsively. */
export function Brand({ className, nameClassName }: { className?: string; nameClassName?: string }) {
  return (
    <Link
      href="/dashboard"
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Sprout className="size-4.5" aria-hidden />
      </span>
      <span className={cn("truncate text-[0.9375rem] font-semibold tracking-tight", nameClassName)}>
        {APP_NAME}
      </span>
    </Link>
  );
}
