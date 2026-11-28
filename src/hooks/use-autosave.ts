"use client";

import { useEffect, useState } from "react";
import { createAutosaver, type AutosaveState } from "@/lib/autosave";
import { errorMessage } from "@/lib/errors";

/**
 * React wrapper around `createAutosaver` that also saves immediately when the
 * page is hidden (switching apps on a phone), closed, or navigated away from.
 *
 * `save` is captured once: key the component by what it saves (e.g. the date)
 * so a new target gets a new saver.
 */
export function useAutosave<T>(save: (value: T) => Promise<void>, delay = 600) {
  const [state, setState] = useState<AutosaveState>({ status: "idle", savedAt: null, error: null });
  const [saver] = useState(() => createAutosaver(save, { delay, onChange: setState, describe: errorMessage }));

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void saver.flush();
    };
    const onPageHide = () => void saver.flush();
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!saver.hasUnsaved()) return;
      void saver.flush();
      event.preventDefault(); // asks "Leave site?" only while a save is outstanding
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("beforeunload", onBeforeUnload);
      void saver.flush(); // in-app navigation away
      saver.dispose();
    };
  }, [saver]);

  return { ...state, schedule: saver.schedule, flush: saver.flush };
}
