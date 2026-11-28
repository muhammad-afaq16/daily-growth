import { describe, expect, it } from "vitest";
import { AuthApiError, AuthRetryableFetchError, AuthWeakPasswordError } from "@supabase/supabase-js";
import { SupabaseConfigError } from "@/lib/supabase/config";
import { describeAuthError } from "./errors";

describe("describeAuthError", () => {
  it("explains known Supabase error codes", () => {
    expect(describeAuthError(new AuthApiError("Invalid login credentials", 400, "invalid_credentials"))).toBe(
      "Email or password is incorrect."
    );
    expect(describeAuthError(new AuthApiError("Email not confirmed", 400, "email_not_confirmed"))).toMatch(
      /confirm your email/
    );
  });

  it("passes through the server message for unknown codes", () => {
    expect(describeAuthError(new AuthApiError("Something specific", 422, "brand_new_code"))).toBe("Something specific");
  });

  it("lists why a password is too weak", () => {
    const error = new AuthWeakPasswordError("weak", 422, ["length", "pwned"]);
    const message = describeAuthError(error);
    expect(message).toMatch(/too weak/);
    expect(message).toMatch(/longer password/);
    expect(message).toMatch(/data breach/);
  });

  it("recognises network failures", () => {
    expect(describeAuthError(new AuthRetryableFetchError("Failed to fetch", 0))).toMatch(/internet connection/);
    expect(describeAuthError(new TypeError("Failed to fetch"))).toMatch(/internet connection/);
  });

  it("shows our own validation and setup messages as written", () => {
    expect(describeAuthError(new Error("The two passwords don't match."))).toBe("The two passwords don't match.");
    expect(describeAuthError(new SupabaseConfigError("URL missing"))).toBe("URL missing");
  });

  it("falls back to a generic message", () => {
    expect(describeAuthError("weird")).toBe("Something went wrong. Please try again.");
  });
});
