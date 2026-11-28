/**
 * Framework-free autosave controller (the React hook is a thin wrapper).
 *
 * - `schedule(value)` saves after `delay` ms of quiet; only the latest value
 *   is written.
 * - `flush()` saves immediately (blur, page hide, unmount).
 * - Saves run one at a time, in order, so an older value can never land
 *   after a newer one.
 * - A failed save keeps the value pending; the next flush retries it,
 *   unless newer text has arrived, which then wins.
 */
export type AutosaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";

export interface AutosaveState {
  status: AutosaveStatus;
  savedAt: number | null;
  error: string | null;
}

export interface Autosaver<T> {
  schedule: (value: T) => void;
  flush: () => Promise<void>;
  /** True while something typed hasn't been confirmed as saved. */
  hasUnsaved: () => boolean;
  getState: () => AutosaveState;
  dispose: () => void;
}

export function createAutosaver<T>(
  save: (value: T) => Promise<void>,
  {
    delay = 600,
    onChange,
    describe = (error) => (error instanceof Error ? error.message : "Your changes couldn't be saved."),
  }: {
    delay?: number;
    onChange?: (state: AutosaveState) => void;
    /** Maps a failure to the message shown to the user. */
    describe?: (error: unknown) => string;
  } = {}
): Autosaver<T> {
  let pending: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue: Promise<void> = Promise.resolve();
  let state: AutosaveState = { status: "idle", savedAt: null, error: null };

  function set(patch: Partial<AutosaveState>) {
    state = { ...state, ...patch };
    onChange?.(state);
  }

  function flush(): Promise<void> {
    clearTimeout(timer);
    if (!pending) return queue;
    const { value } = pending;
    pending = null;
    set({ status: "saving", error: null });
    queue = queue
      .then(() => save(value))
      .then(
        () => {
          if (!pending) set({ status: "saved", savedAt: Date.now() });
        },
        (error: unknown) => {
          pending ??= { value };
          set({
            status: "error",
            error: describe(error),
          });
        }
      );
    return queue;
  }

  return {
    schedule(value) {
      pending = { value };
      set({ status: "dirty" });
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), delay);
    },
    flush,
    hasUnsaved: () => pending !== null || state.status === "saving",
    getState: () => state,
    dispose: () => clearTimeout(timer),
  };
}
