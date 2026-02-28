import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  bookings,
  projects,
  projectMembers,
  googleAccounts,
  users,
} from "@/lib/db/schema";
import { getCalendarClient } from "@/lib/google/calendar";
import { sendCancellationEmail } from "@/lib/email";
import { logger } from "@/lib/logger";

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
          logger.error("Calendar event deletion failed", { bookingId: id, error: String(err) });
          // Continue even if calendar event deletion fails
        }
      }
    }

    // Send cancellation emails (fire-and-forget)
    const [project] = await db
      .select({ name: projects.name, timezone: projects.timezone, ownerId: projects.ownerId })
      .from(projects)
      .where(eq(projects.id, booking.projectId))
      .limit(1);

    if (project) {
      const emailData = {
        clientName: booking.clientName,
        clientEmail: booking.clientEmail,
        projectName: project.name,
        startTime: new Date(booking.startTime * 1000),
        endTime: new Date(booking.endTime * 1000),
        duration: booking.duration,
        timezone: project.timezone,
      };

      // Notify client
      sendCancellationEmail(booking.clientEmail, { ...emailData, isHost: false });

      // Notify host
      const [owner] = await db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, project.ownerId))
        .limit(1);
      if (owner) {
        sendCancellationEmail(owner.email, { ...emailData, isHost: true });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error("Booking PATCH failed", { error: String(error) });
    return NextResponse.json(
      { error: "Failed to update booking" },
      { status: 500 },
    );
  }
}
