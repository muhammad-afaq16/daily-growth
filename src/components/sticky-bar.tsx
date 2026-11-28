import type { ReactNode } from "react";

/**
 * Full-bleed bar that sticks below the mobile top bar (to the top on larger
 * screens). Must be a direct child of <Page> content to bleed to its edges.
 */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky top-[calc(var(--spacing-header)+env(safe-area-inset-top))] z-20 -mx-4 flex flex-col gap-3 border-b bg-background/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8">
      {children}
    </div>
  );
}
