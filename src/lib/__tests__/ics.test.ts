import { describe, it, expect } from "vitest";
import { generateIcs } from "@/lib/ics";

describe("generateIcs", () => {
  const baseEvent = {
    uid: "test-123@qcal",
    summary: "Team Meeting",
    startTime: new Date("2026-04-01T10:00:00Z"),
    endTime: new Date("2026-04-01T10:30:00Z"),
  };

  it("generates valid iCalendar format", () => {
    const ics = generateIcs(baseEvent);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("END:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("END:VEVENT");
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("PRODID:-//qcal//EN");
  });

  it("includes event details", () => {
    const ics = generateIcs(baseEvent);
    expect(ics).toContain("UID:test-123@qcal");
    expect(ics).toContain("SUMMARY:Team Meeting");
    expect(ics).toContain("DTSTART:20260401T100000Z");
    expect(ics).toContain("DTEND:20260401T103000Z");
  });

  it("includes optional description", () => {
    const ics = generateIcs({
      ...baseEvent,
      description: "A team sync meeting",
    });
    expect(ics).toContain("DESCRIPTION:A team sync meeting");
  });

  it("includes attendee information", () => {
    const ics = generateIcs({
      ...baseEvent,
      attendeeName: "Jane Doe",
      attendeeEmail: "jane@example.com",
    });
    expect(ics).toContain("ATTENDEE");
    expect(ics).toContain("CN=Jane Doe");
    expect(ics).toContain("mailto:jane@example.com");
  });

  it("includes organizer", () => {
    const ics = generateIcs({
      ...baseEvent,
      organizerEmail: "host@example.com",
    });
    expect(ics).toContain("ORGANIZER:mailto:host@example.com");
  });

  it("escapes special characters", () => {
    const ics = generateIcs({
      ...baseEvent,
      summary: "Meeting; with, commas\\and semicolons",
    });
    expect(ics).toContain("SUMMARY:Meeting\\; with\\, commas\\\\and semicolons");
  });

  it("uses CRLF line endings", () => {
    const ics = generateIcs(baseEvent);
    expect(ics).toContain("\r\n");
  });
});
