import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";
import { getCalendarClient, listCalendarEvents } from "@/lib/google/calendar";
import { extractConferenceInfo } from "@/lib/conference";

const ACCOUNT_COLORS = [
  "#4285f4",
  "#34a853",
  "#ea4335",
  "#fbbc04",
  "#9c27b0",
  "#ff6d00",
];

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const timeMin = searchParams.get("timeMin");
  const timeMax = searchParams.get("timeMax");

  if (!timeMin || !timeMax) {
    return NextResponse.json(
      { error: "timeMin and timeMax query params required" },
      { status: 400 },
    );
  }

  const accounts = await db
    .select()
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, user.id));

  const events: {
    id: string;
    summary: string;
    start: string;
    end: string;
    allDay: boolean;
    accountEmail: string;
    accountId: string;
    calendarId: string;
    color: string;
    htmlLink?: string;
    description?: string;
    location?: string;
    status?: string;
    organizer?: { email?: string; displayName?: string; self?: boolean };
    attendees?: {
      email?: string;
      displayName?: string;
      responseStatus?: string;
      self?: boolean;
      organizer?: boolean;
    }[];
    conferenceData?: { type: string; joinUrl: string; label: string } | null;
    hangoutLink?: string;
  }[] = [];

  const errors: string[] = [];

  for (let i = 0; i < accounts.length; i++) {
    const account = accounts[i];
    const color = ACCOUNT_COLORS[i % ACCOUNT_COLORS.length];

    try {
      const client = await getCalendarClient(account.id);
      const calEvents = await listCalendarEvents(
        client,
        "primary",
        new Date(timeMin),
        new Date(timeMax),
      );

      for (const ev of calEvents) {
        if (!ev.id) continue;

        const isAllDay = !!ev.start?.date;
        const start = ev.start?.dateTime ?? ev.start?.date ?? "";
        const end = ev.end?.dateTime ?? ev.end?.date ?? "";

        events.push({
          id: ev.id,
          summary: ev.summary ?? "(No title)",
          start,
          end,
          allDay: isAllDay,
          accountEmail: account.googleEmail,
          accountId: account.id,
          calendarId: "primary",
          color,
          htmlLink: ev.htmlLink ?? undefined,
          description: ev.description ?? undefined,
          location: ev.location ?? undefined,
          status: ev.status ?? undefined,
          organizer: ev.organizer
            ? {
                email: ev.organizer.email ?? undefined,
                displayName: ev.organizer.displayName ?? undefined,
                self: ev.organizer.self ?? undefined,
              }
            : undefined,
          attendees: ev.attendees?.map((a) => ({
            email: a.email ?? undefined,
            displayName: a.displayName ?? undefined,
            responseStatus: a.responseStatus ?? undefined,
            self: a.self ?? undefined,
            organizer: a.organizer ?? undefined,
          })),
          conferenceData: extractConferenceInfo(ev),
          hangoutLink: ev.hangoutLink ?? undefined,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        `Failed to fetch events for ${account.googleEmail}:`,
        err,
      );
      errors.push(`${account.googleEmail}: ${message}`);
    }
  }

  return NextResponse.json({ events, errors });
}
