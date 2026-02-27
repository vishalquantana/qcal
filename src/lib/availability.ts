/**
 * Availability slot generation engine.
 *
 * Given a date, duration, working hours, and busy intervals,
 * generates available time slots.
 */

export interface TimeSlot {
  start: Date;
  end: Date;
}

export interface WorkingHoursConfig {
  dayOfWeek: number; // 0 = Sunday, 6 = Saturday
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
}

// Default working hours: Mon-Fri 9:00-17:00
export const DEFAULT_WORKING_HOURS: WorkingHoursConfig[] = [1, 2, 3, 4, 5].map(
  (day) => ({
    dayOfWeek: day,
    startTime: "09:00",
    endTime: "17:00",
  }),
);

/**
 * Parse "HH:MM" into { hours, minutes }.
 */
function parseTime(time: string): { hours: number; minutes: number } {
  const [h, m] = time.split(":").map(Number);
  return { hours: h, minutes: m };
}

/**
 * Create a Date in a specific timezone for a given date + time.
 */
function dateInTimezone(
  dateStr: string,
  hours: number,
  minutes: number,
  timezone: string,
): Date {
  // Build an ISO string for the local time in the target timezone
  const pad = (n: number) => n.toString().padStart(2, "0");
  const localStr = `${dateStr}T${pad(hours)}:${pad(minutes)}:00`;

  // Use Intl to find the UTC offset for this timezone at this local time
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "longOffset",
  });

  // Approximate: create a Date assuming UTC, then adjust
  const approxDate = new Date(localStr + "Z");
  const parts = formatter.formatToParts(approxDate);
  const tzName = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
  // Parse offset like "GMT+05:30" or "GMT-08:00"
  const offsetMatch = tzName.match(/GMT([+-])(\d{1,2}):?(\d{2})?/);

  if (!offsetMatch) {
    // Fallback: use the approximate date
    return approxDate;
  }

  const sign = offsetMatch[1] === "+" ? 1 : -1;
  const offsetHours = parseInt(offsetMatch[2], 10);
  const offsetMinutes = parseInt(offsetMatch[3] || "0", 10);
  const totalOffsetMs = sign * (offsetHours * 60 + offsetMinutes) * 60 * 1000;

  // Local time = UTC + offset, so UTC = Local - offset
  return new Date(approxDate.getTime() - totalOffsetMs);
}

/**
 * Check if two time intervals overlap.
 */
function overlaps(a: TimeSlot, b: TimeSlot): boolean {
  return a.start < b.end && a.end > b.start;
}

/**
 * Generate available time slots for a given date.
 *
 * @param dateStr    - The date in "YYYY-MM-DD" format
 * @param duration   - Meeting duration in minutes
 * @param timezone   - The project's timezone (IANA)
 * @param busySlots  - Array of busy intervals (UTC Dates)
 * @param workingHours - Working hours config (defaults to Mon-Fri 9-5)
 * @param bufferMinutes - Buffer time between meetings
 * @returns Array of available time slots
 */
export function generateAvailableSlots(
  dateStr: string,
  duration: number,
  timezone: string,
  busySlots: TimeSlot[],
  workingHours: WorkingHoursConfig[] = DEFAULT_WORKING_HOURS,
  bufferMinutes: number = 0,
): TimeSlot[] {
  // Determine the day of week for the given date
  const [year, month, day] = dateStr.split("-").map(Number);
  const localDate = new Date(year, month - 1, day);
  const dayOfWeek = localDate.getDay();

  // Find working hours for this day
  const todayHours = workingHours.filter((wh) => wh.dayOfWeek === dayOfWeek);
  if (todayHours.length === 0) return [];

  const slots: TimeSlot[] = [];
  const now = new Date();

  for (const wh of todayHours) {
    const start = parseTime(wh.startTime);
    const end = parseTime(wh.endTime);

    const windowStart = dateInTimezone(dateStr, start.hours, start.minutes, timezone);
    const windowEnd = dateInTimezone(dateStr, end.hours, end.minutes, timezone);

    // Generate slots at 15-minute intervals within the working window
    let cursor = new Date(windowStart);
    while (cursor.getTime() + duration * 60 * 1000 <= windowEnd.getTime()) {
      const slotStart = new Date(cursor);
      const slotEnd = new Date(cursor.getTime() + duration * 60 * 1000);

      // Skip slots in the past
      if (slotStart > now) {
        // Check against busy intervals (including buffer)
        const bufferedSlot: TimeSlot = {
          start: new Date(slotStart.getTime() - bufferMinutes * 60 * 1000),
          end: new Date(slotEnd.getTime() + bufferMinutes * 60 * 1000),
        };

        const isBusy = busySlots.some((busy) => overlaps(bufferedSlot, busy));
        if (!isBusy) {
          slots.push({ start: slotStart, end: slotEnd });
        }
      }

      // Advance by 15 minutes
      cursor = new Date(cursor.getTime() + 15 * 60 * 1000);
    }
  }

  return slots;
}
