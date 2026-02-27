import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  bookings,
  projectMembers,
  googleAccounts,
} from "@/lib/db/schema";
import { getCalendarClient } from "@/lib/google/calendar";

type RouteContext = { params: Promise<{ id: string }> };

const updateBookingSchema = z.object({
  status: z.enum(["cancelled"]),
});

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Get the booking
    const [booking] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, id))
      .limit(1);

    if (!booking) {
      return NextResponse.json(
        { error: "Booking not found" },
        { status: 404 },
      );
    }

    // Verify user is a member of the booking's project
    const [membership] = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, booking.projectId),
          eq(projectMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return NextResponse.json(
        { error: "Booking not found" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = updateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    if (booking.status === "cancelled") {
      return NextResponse.json(
        { error: "Booking is already cancelled" },
        { status: 400 },
      );
    }

    // Cancel the booking
    await db
      .update(bookings)
      .set({ status: "cancelled" })
      .where(eq(bookings.id, id));

    // Try to delete the Google Calendar event
    if (booking.googleEventId) {
      const [member] = await db
        .select({
          googleAccountId: projectMembers.googleAccountId,
          calendarId: googleAccounts.calendarId,
        })
        .from(projectMembers)
        .innerJoin(
          googleAccounts,
          eq(projectMembers.googleAccountId, googleAccounts.id),
        )
        .where(eq(projectMembers.projectId, booking.projectId))
        .limit(1);

      if (member) {
        try {
          const calendarClient = await getCalendarClient(
            member.googleAccountId,
          );
          await calendarClient.events.delete({
            calendarId: member.calendarId,
            eventId: booking.googleEventId,
          });
        } catch (err) {
          console.error("Calendar event deletion error:", err);
          // Continue even if calendar event deletion fails
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Booking PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update booking" },
      { status: 500 },
    );
  }
}
