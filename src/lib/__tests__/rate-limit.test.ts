import { describe, it, expect, beforeEach } from "vitest";
import { rateLimit } from "@/lib/rate-limit";

describe("rateLimit", () => {
  // Use unique keys per test to avoid cross-test interference
  let keyCounter = 0;
  function uniqueKey() {
    return `test-key-${++keyCounter}-${Date.now()}`;
  }

  it("allows requests under the limit", () => {
    const key = uniqueKey();
    const r1 = rateLimit(key, 3, 60_000);
    expect(r1.success).toBe(true);
    expect(r1.remaining).toBe(2);

    const r2 = rateLimit(key, 3, 60_000);
    expect(r2.success).toBe(true);
    expect(r2.remaining).toBe(1);

    const r3 = rateLimit(key, 3, 60_000);
    expect(r3.success).toBe(true);
    expect(r3.remaining).toBe(0);
  });

  it("blocks requests over the limit", () => {
    const key = uniqueKey();
    rateLimit(key, 2, 60_000);
    rateLimit(key, 2, 60_000);

    const r3 = rateLimit(key, 2, 60_000);
    expect(r3.success).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it("resets after the window expires", async () => {
    const key = uniqueKey();
    rateLimit(key, 1, 50); // 50ms window
    const blocked = rateLimit(key, 1, 50);
    expect(blocked.success).toBe(false);

    // Wait for window to expire
    await new Promise((r) => setTimeout(r, 60));

    const afterReset = rateLimit(key, 1, 50);
    expect(afterReset.success).toBe(true);
    expect(afterReset.remaining).toBe(0);
  });

  it("tracks different keys independently", () => {
    const keyA = uniqueKey();
    const keyB = uniqueKey();

    rateLimit(keyA, 1, 60_000);
    const blockedA = rateLimit(keyA, 1, 60_000);
    expect(blockedA.success).toBe(false);

    const allowedB = rateLimit(keyB, 1, 60_000);
    expect(allowedB.success).toBe(true);
  });

  it("returns correct remaining count", () => {
    const key = uniqueKey();
    const r1 = rateLimit(key, 5, 60_000);
    expect(r1.remaining).toBe(4);

    const r2 = rateLimit(key, 5, 60_000);
    expect(r2.remaining).toBe(3);
  });
});
