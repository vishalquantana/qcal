import { describe, it, expect } from "vitest";
import {
  generateAvailableSlots,
  DEFAULT_WORKING_HOURS,
  type WorkingHoursConfig,
} from "@/lib/availability";

describe("generateAvailableSlots", () => {
  // Use a fixed future date that's a Wednesday (dayOfWeek = 3)
  const wednesday = "2026-04-01"; // April 1, 2026 is a Wednesday

  it("returns slots within working hours on a weekday", () => {
    const slots = generateAvailableSlots(
      wednesday,
      30,
      "UTC",
      [], // no busy slots
      DEFAULT_WORKING_HOURS,
      0,
    );

    expect(slots.length).toBeGreaterThan(0);

    // All slots should be 30 minutes
    for (const slot of slots) {
      const durationMs = slot.end.getTime() - slot.start.getTime();
      expect(durationMs).toBe(30 * 60 * 1000);
    }
  });

  it("returns no slots on a weekend", () => {
    // April 4, 2026 is a Saturday
    const saturday = "2026-04-04";
    const slots = generateAvailableSlots(
      saturday,
      30,
      "UTC",
      [],
      DEFAULT_WORKING_HOURS,
      0,
    );

    expect(slots).toHaveLength(0);
  });

  it("excludes busy intervals", () => {
    // Mark 10:00-11:00 UTC as busy
    const busySlots = [
      {
        start: new Date("2026-04-01T10:00:00Z"),
        end: new Date("2026-04-01T11:00:00Z"),
      },
    ];

    const slots = generateAvailableSlots(
      wednesday,
      30,
      "UTC",
      busySlots,
      DEFAULT_WORKING_HOURS,
      0,
    );

    // No slot should overlap with the busy interval
    for (const slot of slots) {
      const overlaps =
        slot.start < busySlots[0].end && slot.end > busySlots[0].start;
      expect(overlaps).toBe(false);
    }
  });

  it("applies buffer minutes", () => {
    // Mark 10:00-10:30 as busy with 15-min buffer
    const busySlots = [
      {
        start: new Date("2026-04-01T10:00:00Z"),
        end: new Date("2026-04-01T10:30:00Z"),
      },
    ];

    const slotsWithBuffer = generateAvailableSlots(
      wednesday,
      30,
      "UTC",
      busySlots,
      DEFAULT_WORKING_HOURS,
      15, // 15 min buffer
    );

    // A slot at 9:45 (ending 10:15) would overlap with buffered busy (9:45 - 10:45), so excluded
    const slotAt945 = slotsWithBuffer.find(
      (s) => s.start.getUTCHours() === 9 && s.start.getUTCMinutes() === 45,
    );
    expect(slotAt945).toBeUndefined();

    // A slot at 10:30 (ending 11:00) would overlap with buffered busy (9:45 - 10:45), so excluded
    const slotAt1030 = slotsWithBuffer.find(
      (s) => s.start.getUTCHours() === 10 && s.start.getUTCMinutes() === 30,
    );
    expect(slotAt1030).toBeUndefined();
  });

  it("respects custom working hours", () => {
    const customHours: WorkingHoursConfig[] = [
      { dayOfWeek: 3, startTime: "14:00", endTime: "16:00" }, // Wed 2pm-4pm
    ];

    const slots = generateAvailableSlots(
      wednesday,
      30,
      "UTC",
      [],
      customHours,
      0,
    );

    expect(slots.length).toBeGreaterThan(0);

    // All slots should be between 14:00 and 16:00 UTC
    for (const slot of slots) {
      expect(slot.start.getUTCHours()).toBeGreaterThanOrEqual(14);
      expect(slot.end.getUTCHours()).toBeLessThanOrEqual(16);
    }
  });

  it("generates slots at 15-minute intervals", () => {
    const slots = generateAvailableSlots(
      wednesday,
      30,
      "UTC",
      [],
      [{ dayOfWeek: 3, startTime: "09:00", endTime: "10:00" }],
      0,
    );

    // Between 9:00 and 10:00 with 30-min duration:
    // 9:00, 9:15, 9:30 (9:45 would end at 10:15 > 10:00)
    // But some may be filtered as "in the past" if running after that time
    // So just check intervals are 15 min apart
    for (let i = 1; i < slots.length; i++) {
      const gap = slots[i].start.getTime() - slots[i - 1].start.getTime();
      expect(gap).toBe(15 * 60 * 1000);
    }
  });

  it("skips past slots", () => {
    // Use a date far in the past
    const pastDate = "2020-01-01"; // Wednesday
    const slots = generateAvailableSlots(
      pastDate,
      30,
      "UTC",
      [],
      [{ dayOfWeek: 3, startTime: "09:00", endTime: "17:00" }],
      0,
    );

    expect(slots).toHaveLength(0);
  });

  it("handles different durations correctly", () => {
    const slots60 = generateAvailableSlots(
      wednesday,
      60,
      "UTC",
      [],
      DEFAULT_WORKING_HOURS,
      0,
    );

    const slots15 = generateAvailableSlots(
      wednesday,
      15,
      "UTC",
      [],
      DEFAULT_WORKING_HOURS,
      0,
    );

    // 15-min slots should have more options than 60-min slots
    expect(slots15.length).toBeGreaterThan(slots60.length);

    // All 60-min slots should be 60 minutes long
    for (const slot of slots60) {
      const durationMs = slot.end.getTime() - slot.start.getTime();
      expect(durationMs).toBe(60 * 60 * 1000);
    }
  });
});
