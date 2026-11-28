import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { describeError, errorMessage } from "./errors";

function named(name: string, inner?: unknown) {
  return Object.assign(new Error("low-level detail"), { name, inner });
}

describe("describeError", () => {
  it("recognises a full disk, even when wrapped by Dexie", () => {
    const error = new Dexie.AbortError("aborted", named("QuotaExceededError"));
    expect(describeError(error).kind).toBe("storage-full");
  });

  it("recognises a database upgraded in another tab", () => {
    expect(describeError(named("VersionError")).kind).toBe("updated-elsewhere");
    expect(describeError(new Dexie.DatabaseClosedError()).kind).toBe("updated-elsewhere");
  });

  it("recognises blocked or missing storage", () => {
    expect(describeError(new Dexie.MissingAPIError()).kind).toBe("storage-unavailable");
    expect(describeError(named("OpenFailedError", named("SecurityError"))).kind).toBe("storage-unavailable");
  });

  it("passes our own validation messages through unchanged", () => {
    expect(describeError(new Error("Category name is required."))).toMatchObject({
      kind: "validation",
      message: "Category name is required.",
    });
    expect(errorMessage(new RangeError("Cannot record answers for a future date."))).toBe(
      "Cannot record answers for a future date."
    );
  });

  it("never shows raw internals for unknown failures", () => {
    const result = describeError(named("TypeError"));
    expect(result.kind).toBe("unknown");
    expect(result.message).not.toContain("low-level");
    expect(describeError("a thrown string").kind).toBe("unknown");
    expect(describeError(undefined).kind).toBe("unknown");
  });
});
