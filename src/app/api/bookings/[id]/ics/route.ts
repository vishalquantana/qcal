import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { bookings, projects } from "@/lib/db/schema";
import { generateIcs } from "@/lib/ics";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;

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

    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, booking.projectId))
      .limit(1);

    const ics = generateIcs({
      uid: `${booking.id}@qcal`,
      summary: `${project?.name ?? "Meeting"} — ${booking.clientName}`,
      description: `Booking via qcal\nClient: ${booking.clientName} (${booking.clientEmail})`,
      startTime: new Date(booking.startTime * 1000),
      endTime: new Date(booking.endTime * 1000),
      attendeeName: booking.clientName,
      attendeeEmail: booking.clientEmail,
    });

    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="${booking.id}.ics"`,
      },
    });
  } catch (error) {
    console.error("ICS generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate calendar file" },
      { status: 500 },
    );
  }
}
