import { google, calendar_v3 } from "googleapis";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";
import { decrypt, encrypt } from "@/lib/crypto";

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback`,
  );
}

/**
 * Get an authenticated Google Calendar client for a given google account.
 * Automatically refreshes the access token if expired.
 */
export async function getCalendarClient(
  googleAccountId: string,
): Promise<calendar_v3.Calendar> {
  const [account] = await db
    .select()
    .from(googleAccounts)
    .where(eq(googleAccounts.id, googleAccountId))
    .limit(1);

  if (!account) {
    throw new Error(`Google account not found: ${googleAccountId}`);
  }

  const oauth2Client = getOAuth2Client();
  const accessToken = decrypt(account.accessToken);
  const refreshToken = decrypt(account.refreshToken);

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: account.tokenExpiresAt,
  });

  // If token is expired or about to expire (within 5 min), refresh it
  if (account.tokenExpiresAt < Date.now() + 5 * 60 * 1000) {
    const { credentials } = await oauth2Client.refreshAccessToken();

    // Persist the new tokens
    await db
      .update(googleAccounts)
      .set({
        accessToken: encrypt(credentials.access_token!),
        refreshToken: credentials.refresh_token
          ? encrypt(credentials.refresh_token)
          : account.refreshToken,
        tokenExpiresAt: credentials.expiry_date ?? Date.now() + 3600 * 1000,
      })
      .where(eq(googleAccounts.id, googleAccountId));
  }

  return google.calendar({ version: "v3", auth: oauth2Client });
}

/**
 * Query FreeBusy for a list of calendar IDs over a time range.
 * Returns an array of busy intervals { start, end } as Date objects.
 */
export async function getFreeBusy(
  calendarClient: calendar_v3.Calendar,
  calendarIds: string[],
  timeMin: Date,
  timeMax: Date,
): Promise<{ start: Date; end: Date }[]> {
  const res = await calendarClient.freebusy.query({
    requestBody: {
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      items: calendarIds.map((id) => ({ id })),
    },
  });

  const busyIntervals: { start: Date; end: Date }[] = [];
  const calendars = res.data.calendars;
  if (calendars) {
    for (const calId of calendarIds) {
      const cal = calendars[calId];
      if (cal?.busy) {
        for (const interval of cal.busy) {
          if (interval.start && interval.end) {
            busyIntervals.push({
              start: new Date(interval.start),
              end: new Date(interval.end),
            });
          }
        }
      }
    }
  }

  return busyIntervals;
}

/**
 * List events from a specific calendar within a time range.
 * Returns singleEvents=true so recurring events are expanded.
 */
export async function listCalendarEvents(
  calendarClient: calendar_v3.Calendar,
  calendarId: string,
  timeMin: Date,
  timeMax: Date,
): Promise<calendar_v3.Schema$Event[]> {
  const events: calendar_v3.Schema$Event[] = [];
  let pageToken: string | undefined;

  do {
    const res = await calendarClient.events.list({
      calendarId,
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      orderBy: "startTime",
      maxResults: 250,
      pageToken,
    });

    if (res.data.items) {
      events.push(...res.data.items);
    }
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return events;
}

/**
 * List all calendars (sub-calendars) for an account.
 */
export async function listCalendarsForAccount(
  calendarClient: calendar_v3.Calendar,
): Promise<calendar_v3.Schema$CalendarListEntry[]> {
  const calendars: calendar_v3.Schema$CalendarListEntry[] = [];
  let pageToken: string | undefined;

  do {
    const res = await calendarClient.calendarList.list({
      maxResults: 250,
      pageToken,
    });

    if (res.data.items) {
      calendars.push(...res.data.items);
    }
    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return calendars;
}

/**
 * Create a copy of an event on another calendar (for cross-calendar sync).
 */
export async function createSyncCopyEvent(
  calendarClient: calendar_v3.Calendar,
  calendarId: string,
  sourceEvent: calendar_v3.Schema$Event,
  sourceAccountId: string,
): Promise<string | null> {
  const res = await calendarClient.events.insert({
    calendarId,
    requestBody: {
      summary: sourceEvent.summary,
      description: sourceEvent.description,
      location: sourceEvent.location,
      start: sourceEvent.start,
      end: sourceEvent.end,
      extendedProperties: {
        private: {
          qcalSyncSource: sourceAccountId,
        },
      },
    },
  });
  return res.data.id ?? null;
}

/**
 * Update a synced copy event.
 */
export async function updateSyncCopyEvent(
  calendarClient: calendar_v3.Calendar,
  calendarId: string,
  eventId: string,
  sourceEvent: calendar_v3.Schema$Event,
): Promise<void> {
  await calendarClient.events.update({
    calendarId,
    eventId,
    requestBody: {
      summary: sourceEvent.summary,
      description: sourceEvent.description,
      location: sourceEvent.location,
      start: sourceEvent.start,
      end: sourceEvent.end,
    },
  });
}

/**
 * Delete a synced copy event. Handles 410 Gone gracefully.
 */
export async function deleteSyncCopyEvent(
  calendarClient: calendar_v3.Calendar,
  calendarId: string,
  eventId: string,
): Promise<void> {
  try {
    await calendarClient.events.delete({ calendarId, eventId });
  } catch (err: unknown) {
    const status = (err as { code?: number }).code;
    if (status === 410 || status === 404) {
      // Already deleted
      return;
    }
    throw err;
  }
}

/**
 * Create a Google Calendar event for a booking.
 */
export async function createCalendarEvent(
  calendarClient: calendar_v3.Calendar,
  calendarId: string,
  event: {
    summary: string;
    description?: string;
    startTime: Date;
    endTime: Date;
    attendeeEmail?: string;
    timezone: string;
  },
): Promise<string | null> {
  const res = await calendarClient.events.insert({
    calendarId,
    requestBody: {
      summary: event.summary,
      description: event.description,
      start: {
        dateTime: event.startTime.toISOString(),
        timeZone: event.timezone,
      },
      end: {
        dateTime: event.endTime.toISOString(),
        timeZone: event.timezone,
      },
      attendees: event.attendeeEmail
        ? [{ email: event.attendeeEmail }]
        : undefined,
    },
  });

  return res.data.id ?? null;
}
