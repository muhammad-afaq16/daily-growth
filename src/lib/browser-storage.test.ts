import { describe, expect, it } from "vitest";
import { formatBytes } from "./browser-storage";

describe("formatBytes", () => {
  it("formats sizes readably", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(250 * 1024 * 1024)).toBe("250 MB");
    expect(formatBytes(-1)).toBe("—");
  });
});
