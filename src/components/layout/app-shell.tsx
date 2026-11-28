import { TodayProgressProvider } from "@/hooks/use-today-progress";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MobileHeader } from "./mobile-header";
import { MobileTabBar } from "./mobile-tab-bar";
import { Sidebar } from "./sidebar";

/**
 * Responsive shell:
 * - phone (< md): slim top bar + bottom tab bar
 * - tablet (md): icon rail
 * - desktop (lg+): full sidebar
 * The document scrolls; sidebar and bars stay put.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <TodayProgressProvider>
        <a
          href="#main"
          className="sr-only rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to content
        </a>
        <div className="flex min-h-dvh">
          <Sidebar className="hidden md:flex" />
          <div className="flex min-w-0 flex-1 flex-col">
            <MobileHeader className="md:hidden" />
            <main
              id="main"
              tabIndex={-1}
              className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] outline-none md:pb-0"
            >
              {children}
            </main>
          </div>
        </div>
        <MobileTabBar className="md:hidden" />
      </TodayProgressProvider>
    </TooltipProvider>
  );
}
