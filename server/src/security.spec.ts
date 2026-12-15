// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LKzRA — CRM Inova Community
import { describe, expect, it } from "vitest";
import { LoginLimiter } from "./auth/auth";
import { isWeakSecret } from "./common/config";

describe("isWeakSecret", () => {
  it("refuses example and short values", () => {
    expect(isWeakSecret("change-me", 10)).toBe(true);
    expect(isWeakSecret("changeme-but-much-longer-than-needed-1234", 32)).toBe(true);
    expect(isWeakSecret("short", 10)).toBe(true);
    expect(isWeakSecret("", 32)).toBe(true);
  });

  it("accepts a long random value", () => {
    expect(isWeakSecret("9f2c4e7a1b8d3f6e0a5c2b9d4e7f1a3c6b8d0e2f4a7c9b1d3e5f7a9c2b4d6e8f", 32)).toBe(false);
  });
});

describe("LoginLimiter", () => {
  it("locks an account after 5 wrong passwords from the same address", () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 5; i++) {
      limiter.check("1.2.3.4", "a@x.com");
      limiter.fail("1.2.3.4", "a@x.com");
    }
    expect(() => limiter.check("1.2.3.4", "a@x.com")).toThrow(/Too many attempts/);
    // Another address is not affected.
    expect(() => limiter.check("5.6.7.8", "a@x.com")).not.toThrow();
  });

  it("forgets the failures after a correct password", () => {
    const limiter = new LoginLimiter();
    for (let i = 0; i < 4; i++) limiter.fail("1.2.3.4", "a@x.com");
    limiter.reset("1.2.3.4", "a@x.com");
    limiter.fail("1.2.3.4", "a@x.com");
    expect(() => limiter.check("1.2.3.4", "a@x.com")).not.toThrow();
  });
});
