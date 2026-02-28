import { NextRequest, NextResponse } from "next/server";
import { eq, and, lt, gt } from "drizzle-orm";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import {
  projects,
  projectMembers,
  googleAccounts,
  bookings,
  bookingFormFields,
  users,
} from "@/lib/db/schema";
import { getCalendarClient, createCalendarEvent } from "@/lib/google/calendar";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { sendBookingConfirmation, sendHostNotification } from "@/lib/email";
import { logger } from "@/lib/logger";

type RouteContext = { params: Promise<{ slug: string }> };

const bookingSchema = z.object({
  startTime: z.string().datetime(),
  duration: z.number().int().positive(),
  clientName: z.string().min(1).max(200),
  clientEmail: z.string().email().max(320),
  formData: z.record(z.string(), z.string()).optional(),
});

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;

    // Rate limit: 10 bookings per IP per minute
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rl = rateLimit(`book:${ip}`, 10, 60_000);
    if (!rl.success) return rateLimitResponse();

    const body = await request.json();

    const parsed = bookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { startTime, duration, clientName, clientEmail, formData } =
      parsed.data;

    // Look up project
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    if (!project) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 },
      );
    }

    // Validate duration is allowed
    const allowedDurations: number[] = JSON.parse(project.durations);
    if (!allowedDurations.includes(duration)) {
      return NextResponse.json(
        { error: `Duration must be one of: ${allowedDurations.join(", ")}` },
        { status: 400 },
      );
    }

    // Validate required form fields
    const requiredFields = await db
      .select()
      .from(bookingFormFields)
      .where(eq(bookingFormFields.projectId, project.id));

    for (const field of requiredFields) {
      if (field.required && (!formData || !formData[field.id]?.trim())) {
        return NextResponse.json(
          { error: `Field "${field.label}" is required` },
          { status: 400 },
        );
      }
    }

    const start = new Date(startTime);
    const end = new Date(start.getTime() + duration * 60 * 1000);
    const startUnix = Math.floor(start.getTime() / 1000);
    const endUnix = Math.floor(end.getTime() / 1000);

    // Double-booking prevention: check for overlapping confirmed bookings
    const [overlapping] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.projectId, project.id),
          eq(bookings.status, "confirmed"),
          lt(bookings.startTime, endUnix),
          gt(bookings.endTime, startUnix),
        ),
      )
      .limit(1);

    if (overlapping) {
      return NextResponse.json(
        { error: "This time slot is no longer available. Please choose another." },
        { status: 409 },
      );
    }

    // Create booking record
    const [booking] = await db
      .insert(bookings)
      .values({
        projectId: project.id,
        startTime: startUnix,
        endTime: endUnix,
        duration,
        clientName,
        clientEmail,
        formData: JSON.stringify(formData ?? {}),
        status: "confirmed",
      })
      .returning();

    // Create Google Calendar events for ALL members' insertion calendars
    const allMembers = await db
      .select({
        googleAccountId: projectMembers.googleAccountId,
        calendarId: googleAccounts.calendarId,
      })
      .from(projectMembers)
      .innerJoin(
        googleAccounts,
        eq(projectMembers.googleAccountId, googleAccounts.id),
      )
      .where(eq(projectMembers.projectId, project.id));

    let firstEventId: string | null = null;

    for (const member of allMembers) {
      try {
        const calendarClient = await getCalendarClient(
          member.googleAccountId,
        );
        const eventId = await createCalendarEvent(
          calendarClient,
          member.calendarId,
          {
            summary: `${project.name} — ${clientName}`,
            description: `Booking via qcal\nClient: ${clientName} (${clientEmail})`,
            startTime: start,
            endTime: end,
            attendeeEmail: clientEmail,
            timezone: project.timezone,
          },
        );

        if (eventId && !firstEventId) {
          firstEventId = eventId;
        }
      } catch (err) {
        logger.error("Calendar event creation failed", {
          slug,
          googleAccountId: member.googleAccountId,
          error: String(err),
        });
      }
    }

    // Store the first member's eventId for backward compatibility
    if (firstEventId) {
      await db
        .update(bookings)
        .set({ googleEventId: firstEventId })
        .where(eq(bookings.id, booking.id));
    }

    // Send email notifications (fire-and-forget)
    const emailData = {
      clientName,
      clientEmail,
      projectName: project.name,
      startTime: start,
      endTime: end,
      duration,
      timezone: project.timezone,
    };
    sendBookingConfirmation(emailData);

    // Notify the project owner
    const [owner] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, project.ownerId))
      .limit(1);
    if (owner) {
      sendHostNotification(owner.email, emailData);
    }

    return NextResponse.json(
      {
        id: booking.id,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        duration,
        clientName,
        clientEmail,
        status: "confirmed",
      },
      { status: 201 },
    );
  } catch (error) {
    logger.error("Booking creation failed", { error: String(error) });
    return NextResponse.json(
      { error: "Failed to create booking" },
      { status: 500 },
    );
  }
}
