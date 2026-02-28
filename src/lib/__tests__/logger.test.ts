import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { logger } from "@/lib/logger";

describe("logger", () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("logs info messages as JSON", () => {
    logger.info("test message");
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    const output = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(output.level).toBe("info");
    expect(output.message).toBe("test message");
    expect(output.timestamp).toBeDefined();
  });

  it("logs error messages to console.error", () => {
    logger.error("something broke");
    expect(errorSpy).toHaveBeenCalledTimes(1);
    const output = JSON.parse(errorSpy.mock.calls[0][0]);
    expect(output.level).toBe("error");
    expect(output.message).toBe("something broke");
  });

  it("logs warn messages to console.warn", () => {
    logger.warn("watch out");
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const output = JSON.parse(warnSpy.mock.calls[0][0]);
    expect(output.level).toBe("warn");
  });

  it("includes metadata in log output", () => {
    logger.info("request", { method: "POST", path: "/api/test" });
    const output = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(output.method).toBe("POST");
    expect(output.path).toBe("/api/test");
  });

  it("includes ISO timestamp", () => {
    logger.info("test");
    const output = JSON.parse(consoleSpy.mock.calls[0][0]);
    expect(() => new Date(output.timestamp)).not.toThrow();
    expect(output.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
