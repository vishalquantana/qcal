function formatIcsDate(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

interface IcsEvent {
  uid: string;
  summary: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  attendeeName?: string;
  attendeeEmail?: string;
  organizerEmail?: string;
}

export function generateIcs(event: IcsEvent): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//qcal//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTART:${formatIcsDate(event.startTime)}`,
    `DTEND:${formatIcsDate(event.endTime)}`,
    `SUMMARY:${escapeIcsText(event.summary)}`,
  ];

  if (event.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  }

  if (event.organizerEmail) {
    lines.push(`ORGANIZER:mailto:${event.organizerEmail}`);
  }

  if (event.attendeeEmail) {
    const name = event.attendeeName
      ? `;CN=${escapeIcsText(event.attendeeName)}`
      : "";
    lines.push(
      `ATTENDEE;ROLE=REQ-PARTICIPANT${name}:mailto:${event.attendeeEmail}`,
    );
  }

  lines.push(`DTSTAMP:${formatIcsDate(new Date())}`);
  lines.push("END:VEVENT");
  lines.push("END:VCALENDAR");

  return lines.join("\r\n");
}
