import { Brand } from "@/components/layout/brand";

/** Sign-in screens: a single centred card, no app navigation. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      id="main"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10 pt-[max(2.5rem,env(safe-area-inset-top))]"
    >
      <Brand />
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
