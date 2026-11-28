import { describe, expect, it } from "vitest";
import { SupabaseConfigError, readSupabaseConfig } from "./config";

/** Builds an unsigned JWT-shaped string with the given role claim. */
function fakeJwt(role: string): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ iss: "supabase", role })}.signature`;
}

const URL_OK = "https://abcdefgh.supabase.co";

describe("readSupabaseConfig", () => {
  it("accepts a publishable key and normalises the URL", () => {
    expect(readSupabaseConfig({ url: ` ${URL_OK}/ `, key: " sb_publishable_abc " })).toEqual({
      url: URL_OK,
      key: "sb_publishable_abc",
    });
  });

  it("accepts a legacy anon JWT", () => {
    const key = fakeJwt("anon");
    expect(readSupabaseConfig({ url: URL_OK, key }).key).toBe(key);
  });

  it("allows http only for local development", () => {
    expect(readSupabaseConfig({ url: "http://127.0.0.1:54321", key: "sb_publishable_x" }).url).toBe(
      "http://127.0.0.1:54321"
    );
    expect(() => readSupabaseConfig({ url: "http://example.com", key: "sb_publishable_x" })).toThrow(/https/);
  });

  it.each([
    [{ url: undefined, key: "sb_publishable_x" }, /NEXT_PUBLIC_SUPABASE_URL is not set/],
    [{ url: "  ", key: "sb_publishable_x" }, /NEXT_PUBLIC_SUPABASE_URL is not set/],
    [{ url: URL_OK, key: undefined }, /NEXT_PUBLIC_SUPABASE_ANON_KEY is not set/],
    [{ url: "not a url", key: "sb_publishable_x" }, /not a valid URL/],
  ])("rejects missing or malformed settings %#", (env, message) => {
    expect(() => readSupabaseConfig(env)).toThrow(SupabaseConfigError);
    expect(() => readSupabaseConfig(env)).toThrow(message);
  });

  it.each([["sb_secret_abc"], [fakeJwt("service_role")]])("refuses secret keys in the browser %#", (key) => {
    expect(() => readSupabaseConfig({ url: URL_OK, key })).toThrow(/secret \(service-role\) key/);
  });
});
