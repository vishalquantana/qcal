import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";
import { getCalendarClient } from "@/lib/google/calendar";

type RouteContext = { params: Promise<{ eventId: string }> };

const rsvpSchema = z.object({
  accountId: z.string(),
  calendarId: z.string(),
  responseStatus: z.enum(["accepted", "declined", "tentative"]),
});

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { eventId } = await context.params;

    const body = await request.json();
    const parsed = rsvpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { accountId, calendarId, responseStatus } = parsed.data;

    // Verify the account belongs to this user
    const [account] = await db
      .select()
      .from(googleAccounts)
      .where(
        and(
          eq(googleAccounts.id, accountId),
          eq(googleAccounts.userId, user.id),
        ),
      )
      .limit(1);

    if (!account) {
      return NextResponse.json(
        { error: "Account not found" },
        { status: 404 },
      );
    }

    const client = await getCalendarClient(accountId);

    // Fetch the event to find the self attendee
    const eventRes = await client.events.get({
      calendarId,
      eventId,
    });

    const event = eventRes.data;
    const attendees = event.attendees ?? [];

    // Find self attendee (self === true or matching email)
    const selfIndex = attendees.findIndex(
      (a) => a.self === true || a.email === account.googleEmail,
    );

    if (selfIndex === -1) {
      return NextResponse.json(
        { error: "You are not an attendee of this event" },
        { status: 400 },
      );
    }

    // Update the response status
    attendees[selfIndex] = {
      ...attendees[selfIndex],
      responseStatus,
    };

    await client.events.patch({
      calendarId,
      eventId,
      requestBody: { attendees },
    });

    return NextResponse.json({ success: true, responseStatus });
  } catch (error) {
    console.error("RSVP update failed:", error);
    return NextResponse.json(
      { error: "Failed to update RSVP" },
      { status: 500 },
    );
  }
}
