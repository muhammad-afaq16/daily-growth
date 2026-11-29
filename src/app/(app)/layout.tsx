import { AppShell } from "@/components/layout/app-shell";
import { AuthGate } from "@/components/layout/auth-gate";
import { DataProvider } from "@/components/data-provider";

/** Every page of the app itself: signed-in users only, inside the navigation shell. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DataProvider>
      <AuthGate>
        <AppShell>{children}</AppShell>
      </AuthGate>
    </DataProvider>
  );
}
