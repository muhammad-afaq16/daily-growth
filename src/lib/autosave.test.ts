import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosaver, type AutosaveState } from "./autosave";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(save: (value: string) => Promise<void>) {
  const states: AutosaveState[] = [];
  const saver = createAutosaver(save, { delay: 600, onChange: (s) => states.push(s) });
  return { saver, states, last: () => states.at(-1) };
}

describe("createAutosaver", () => {
  it("debounces and saves only the latest value", async () => {
    const save = vi.fn(async () => {});
    const { saver, last } = setup(save);
    saver.schedule("a");
    saver.schedule("ab");
    saver.schedule("abc");
    expect(last()?.status).toBe("dirty");
    expect(save).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(600);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("abc");
    expect(last()).toMatchObject({ status: "saved", error: null });
    expect(last()?.savedAt).toEqual(expect.any(Number));
  });

  it("flush saves immediately (blur / page hide / unmount)", async () => {
    const save = vi.fn(async () => {});
    const { saver } = setup(save);
    saver.schedule("typed");
    await saver.flush();
    expect(save).toHaveBeenCalledWith("typed");
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1); // timer was cancelled
  });

  it("flush with nothing pending does nothing", async () => {
    const save = vi.fn(async () => {});
    const { saver } = setup(save);
    await saver.flush();
    expect(save).not.toHaveBeenCalled();
    expect(saver.hasUnsaved()).toBe(false);
  });

  it("keeps the text after a failure and retries it on the next flush", async () => {
    const save = vi
      .fn<(value: string) => Promise<void>>()
      .mockRejectedValueOnce(new Error("Disk full"))
      .mockResolvedValue(undefined);
    const { saver, last } = setup(save);
    saver.schedule("precious words");
    await saver.flush();
    expect(last()).toMatchObject({ status: "error", error: "Disk full" });
    expect(saver.hasUnsaved()).toBe(true);

    await saver.flush();
    expect(save).toHaveBeenLastCalledWith("precious words");
    expect(last()?.status).toBe("saved");
    expect(saver.hasUnsaved()).toBe(false);
  });

  it("newer text wins over a failed older save", async () => {
    let fail = true;
    const save = vi.fn(async () => {
      if (fail) throw new Error("nope");
    });
    const { saver } = setup(save);
    saver.schedule("old");
    const first = saver.flush();
    saver.schedule("new"); // typed while the failing save was in flight
    await first;
    fail = false;
    await saver.flush();
    expect(save).toHaveBeenLastCalledWith("new");
  });

  it("runs saves in order, never letting an older value land last", async () => {
    const written: string[] = [];
    let release!: () => void;
    const save = vi.fn((value: string) =>
      value === "first"
        ? new Promise<void>((resolve) => {
            release = () => {
              written.push(value);
              resolve();
            };
          })
        : Promise.resolve().then(() => void written.push(value))
    );
    const { saver } = setup(save);
    saver.schedule("first");
    const a = saver.flush();
    saver.schedule("second");
    const b = saver.flush();
    await Promise.resolve();
    release();
    await Promise.all([a, b]);
    expect(written).toEqual(["first", "second"]);
  });

  it("reports unsaved while dirty or saving", async () => {
    const save = vi.fn(async () => {});
    const { saver } = setup(save);
    expect(saver.hasUnsaved()).toBe(false);
    saver.schedule("x");
    expect(saver.hasUnsaved()).toBe(true);
    await saver.flush();
    expect(saver.hasUnsaved()).toBe(false);
  });
});
