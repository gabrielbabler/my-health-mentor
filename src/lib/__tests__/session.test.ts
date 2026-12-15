import { describe, expect, it } from "vitest";
import { isLocalDevAuthBypassEnabled } from "../session";

describe("local dev auth bypass", () => {
  it("enables bypass only in development unless explicitly disabled", () => {
    expect(isLocalDevAuthBypassEnabled("development", undefined)).toBe(true);
    expect(isLocalDevAuthBypassEnabled("development", "true")).toBe(true);
    expect(isLocalDevAuthBypassEnabled("development", "false")).toBe(false);
  });

  it("never enables bypass in production or test", () => {
    expect(isLocalDevAuthBypassEnabled("production", "true")).toBe(false);
    expect(isLocalDevAuthBypassEnabled("production", undefined)).toBe(false);
    expect(isLocalDevAuthBypassEnabled("test", "true")).toBe(false);
  });
});
