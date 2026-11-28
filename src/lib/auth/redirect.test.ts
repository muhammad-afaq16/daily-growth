import { describe, expect, it } from "vitest";
import { HOME_PATH, loginHref, readLinkError, safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it.each([
    ["/history?date=2026-11-01", "/history?date=2026-11-01"],
    ["/settings#data", "/settings#data"],
    ["/daily-checklist", "/daily-checklist"],
  ])("keeps same-site paths: %s", (raw, expected) => {
    expect(safeNextPath(raw)).toBe(expected);
  });

  it.each([
    [null],
    [""],
    ["dashboard"],
    ["https://evil.example/"],
    ["//evil.example"],
    ["/\\evil.example"],
    ["/\t/evil.example"],
    ["/login"],
    ["/login?next=/history"],
    ["/auth/callback?code=x"],
  ])("falls back to the dashboard for unsafe or looping targets: %s", (raw) => {
    expect(safeNextPath(raw)).toBe(HOME_PATH);
  });
});

describe("loginHref", () => {
  it("omits the default destination", () => {
    expect(loginHref("/dashboard")).toBe("/login");
  });

  it("remembers the page and why the user was signed out", () => {
    expect(loginHref("/history?date=2026-11-01", true)).toBe(
      "/login?next=%2Fhistory%3Fdate%3D2026-11-01&reason=signed-out"
    );
  });
});

describe("readLinkError", () => {
  it("reads Supabase's error from the query or the hash", () => {
    expect(readLinkError("?error=access_denied&error_description=Email+link+is+invalid+or+has+expired", "")).toBe(
      "Email link is invalid or has expired"
    );
    expect(readLinkError("", "#error_description=Token%20expired")).toBe("Token expired");
  });

  it("returns null for a normal link", () => {
    expect(readLinkError("?code=abc", "")).toBeNull();
  });
});
