import { afterEach, describe, expect, it } from "vitest";
import { THEME_INIT_SCRIPT, isThemePreference } from "./theme";

/** Runs the real pre-paint <head> script against a minimal fake browser. */
function runInitScript({ stored, systemDark, storageThrows = false }: { stored: string | null; systemDark: boolean; storageThrows?: boolean }) {
  const attributes: Record<string, string> = {};
  const root = {
    setAttribute: (name: string, value: string) => (attributes[name] = value),
    style: { colorScheme: "" },
  };
  const g = globalThis as Record<string, unknown>;
  g.document = { documentElement: root };
  g.window = { matchMedia: () => ({ matches: systemDark }) };
  g.localStorage = {
    getItem: () => {
      if (storageThrows) throw new Error("blocked");
      return stored;
    },
  };
  new Function(THEME_INIT_SCRIPT)();
  return { theme: attributes["data-theme"], colorScheme: root.style.colorScheme };
}

afterEach(() => {
  const g = globalThis as Record<string, unknown>;
  delete g.document;
  delete g.window;
  delete g.localStorage;
});

describe("THEME_INIT_SCRIPT (runs before first paint)", () => {
  it("applies an explicit choice regardless of the OS", () => {
    expect(runInitScript({ stored: "dark", systemDark: false })).toEqual({ theme: "dark", colorScheme: "dark" });
    expect(runInitScript({ stored: "light", systemDark: true })).toEqual({ theme: "light", colorScheme: "light" });
  });

  it("follows the OS for 'system' or no saved choice", () => {
    expect(runInitScript({ stored: "system", systemDark: true }).theme).toBe("dark");
    expect(runInitScript({ stored: null, systemDark: false }).theme).toBe("light");
  });

  it("never throws when storage is blocked (private mode)", () => {
    expect(() => runInitScript({ stored: null, systemDark: true, storageThrows: true })).not.toThrow();
  });
});

describe("isThemePreference", () => {
  it("accepts only known values", () => {
    expect(["light", "dark", "system"].every(isThemePreference)).toBe(true);
    expect(["auto", "", null].some(isThemePreference)).toBe(false);
  });
});
