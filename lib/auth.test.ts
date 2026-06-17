import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSessionToken, isAuthConfigured, verifyPassword, verifySessionToken } from "./auth";

describe("auth", () => {
  const prevPassword = process.env.APP_PASSWORD;
  const prevSecret = process.env.AUTH_SECRET;

  beforeEach(() => {
    process.env.APP_PASSWORD = "test-pass-123";
    process.env.AUTH_SECRET = "0123456789abcdef0123456789abcdef";
  });

  afterEach(() => {
    process.env.APP_PASSWORD = prevPassword;
    process.env.AUTH_SECRET = prevSecret;
  });

  it("verifies passwords and signs session tokens", async () => {
    expect(isAuthConfigured()).toBe(true);
    expect(await verifyPassword("test-pass-123")).toBe(true);
    expect(await verifyPassword("wrong")).toBe(false);

    const token = await createSessionToken();
    expect(await verifySessionToken(token)).toBe(true);
    expect(await verifySessionToken(`${token}tampered`)).toBe(false);
  });
});
