"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Registers the offline service worker (production builds only) and, when a
 * new version has been downloaded, offers a one-tap reload. Answers and
 * reflections are saved continuously, so reloading never loses work.
 */
export function ServiceWorkerManager() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    let reloading = false;
    let stopWatchingVisibility = () => {};
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    sw.addEventListener("controllerchange", onControllerChange);

    sw.register("/sw.js")
      .then((registration) => {
        // Only offer an update when replacing an existing version (not on first install).
        if (registration.waiting && sw.controller) setWaiting(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed" && sw.controller) setWaiting(installing);
          });
        });
        // Check for a new version whenever the app comes back to the foreground.
        const onVisible = () => {
          if (document.visibilityState === "visible") void registration.update().catch(() => {});
        };
        document.addEventListener("visibilitychange", onVisible);
        stopWatchingVisibility = () => document.removeEventListener("visibilitychange", onVisible);
      })
      .catch((error: unknown) => console.warn("Service worker registration failed", error));

    return () => {
      sw.removeEventListener("controllerchange", onControllerChange);
      stopWatchingVisibility();
    };
  }, []);

  if (!waiting) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-xl bg-popover px-4 py-3 text-sm text-popover-foreground shadow-lg ring-1 ring-border md:right-6 md:bottom-6 md:left-auto"
    >
      <span>A new version is ready.</span>
      <Button size="sm" onClick={() => waiting.postMessage({ type: "SKIP_WAITING" })}>
        <RefreshCw aria-hidden /> Reload
      </Button>
    </div>
  );
}
