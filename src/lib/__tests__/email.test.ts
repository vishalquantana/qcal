import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockSend } = vi.hoisted(() => {
  const mockSend = vi.fn().mockResolvedValue({ id: "mock-email-id" });
  return { mockSend };
});

vi.mock("resend", () => ({
  Resend: class MockResend {
    emails = { send: mockSend };
  },
}));

import {
  sendBookingConfirmation,
  sendHostNotification,
  sendCancellationEmail,
} from "@/lib/email";

describe("email service", () => {
  beforeEach(() => {
    mockSend.mockClear();
  });

  const baseData = {
    clientName: "Jane Doe",
    clientEmail: "jane@example.com",
    projectName: "Test Project",
    startTime: new Date("2026-04-01T10:00:00Z"),
    endTime: new Date("2026-04-01T10:30:00Z"),
    duration: 30,
    timezone: "UTC",
  };

  it("sends booking confirmation to client", async () => {
    await sendBookingConfirmation(baseData);
    expect(mockSend).toHaveBeenCalledTimes(1);
    const call = mockSend.mock.calls[0][0];
    expect(call.to).toBe("jane@example.com");
    expect(call.subject).toContain("Booking Confirmed");
    expect(call.html).toContain("Jane Doe");
  });

  it("sends host notification", async () => {
    await sendHostNotification("host@example.com", baseData);
    expect(mockSend).toHaveBeenCalledTimes(1);
    const call = mockSend.mock.calls[0][0];
    expect(call.to).toBe("host@example.com");
    expect(call.subject).toContain("New Booking");
  });

  it("sends cancellation email to client", async () => {
    await sendCancellationEmail("jane@example.com", {
      ...baseData,
      isHost: false,
    });
    expect(mockSend).toHaveBeenCalledTimes(1);
    const call = mockSend.mock.calls[0][0];
    expect(call.to).toBe("jane@example.com");
    expect(call.subject).toContain("Cancelled");
  });

  it("sends cancellation email to host", async () => {
    await sendCancellationEmail("host@example.com", {
      ...baseData,
      isHost: true,
    });
    expect(mockSend).toHaveBeenCalledTimes(1);
    const call = mockSend.mock.calls[0][0];
    expect(call.to).toBe("host@example.com");
    expect(call.subject).toContain("Cancelled");
    expect(call.html).toContain("Jane Doe");
  });

  it("does not throw on send failure", async () => {
    mockSend.mockRejectedValueOnce(new Error("API error"));
    await expect(
      sendBookingConfirmation(baseData),
    ).resolves.toBeUndefined();
  });
});
