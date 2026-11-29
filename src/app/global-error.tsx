"use client";

import "./globals.css";

/**
 * Last-resort fallback when the root layout itself fails. It replaces the
 * whole document, so it's deliberately minimal and follows the OS theme.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>Something went wrong · My Daily Growth</title>
        <meta name="color-scheme" content="light dark" />
      </head>
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
        <main className="flex max-w-sm flex-col items-center gap-3 text-center">
          <h1 className="type-section-title">Something went wrong</h1>
          <p className="text-muted-foreground">
            The app couldn&apos;t start. Your saved data is stored in your account and hasn&apos;t been
            touched. Try again, or reload the page.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => retry()}
              className="rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg px-3.5 py-2 text-sm font-medium ring-1 ring-border"
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
