import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import {
  projects,
  projectMembers,
  googleAccounts,
  bookings,
  bookingFormFields,
} from "@/lib/db/schema";
import { getCalendarClient, createCalendarEvent } from "@/lib/google/calendar";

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

    // Create Google Calendar event for the first member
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
      .where(eq(projectMembers.projectId, project.id))
      .limit(1);

    if (member) {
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

        if (eventId) {
          await db
            .update(bookings)
            .set({ googleEventId: eventId })
            .where(eq(bookings.id, booking.id));
        }
      } catch (err) {
        console.error("Calendar event creation error:", err);
        // Booking is still created even if calendar event fails
      }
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
    console.error("Booking creation error:", error);
    return NextResponse.json(
      { error: "Failed to create booking" },
      { status: 500 },
    );
  }
}
