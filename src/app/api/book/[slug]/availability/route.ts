import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  projects,
  projectMembers,
  googleAccounts,
  projectWorkingHours,
} from "@/lib/db/schema";
import { getCalendarClient, getFreeBusy } from "@/lib/google/calendar";
import {
  generateAvailableSlots,
  DEFAULT_WORKING_HOURS,
  type WorkingHoursConfig,
} from "@/lib/availability";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date"); // YYYY-MM-DD
    const durationStr = searchParams.get("duration");

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json(
        { error: "date parameter required (YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    if (!durationStr) {
      return NextResponse.json(
        { error: "duration parameter required (minutes)" },
        { status: 400 },
      );
    }

    const duration = parseInt(durationStr, 10);
    if (isNaN(duration) || duration < 1) {
      return NextResponse.json(
        { error: "duration must be a positive number" },
        { status: 400 },
      );
    }

    // Look up the project by slug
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

    // Get all project members with their google accounts
    const members = await db
      .select({
        memberId: projectMembers.id,
        googleAccountId: projectMembers.googleAccountId,
        calendarId: googleAccounts.calendarId,
      })
      .from(projectMembers)
      .innerJoin(
        googleAccounts,
        eq(projectMembers.googleAccountId, googleAccounts.id),
      )
      .where(eq(projectMembers.projectId, project.id));

    if (members.length === 0) {
      return NextResponse.json({ slots: [] });
    }

    // Get working hours for project members (fall back to defaults)
    const memberIds = members.map((m) => m.memberId);
    const workingHoursRows = await db
      .select()
      .from(projectWorkingHours)
      .where(eq(projectWorkingHours.projectMemberId, memberIds[0]));

    let workingHours: WorkingHoursConfig[];
    if (workingHoursRows.length > 0) {
      workingHours = workingHoursRows.map((wh) => ({
        dayOfWeek: wh.dayOfWeek,
        startTime: wh.startTime,
        endTime: wh.endTime,
      }));
    } else {
      workingHours = DEFAULT_WORKING_HOURS;
    }

    // Compute the time range for FreeBusy query (full day in project timezone)
    const [year, month, day] = date.split("-").map(Number);
    const dayStart = new Date(
      Date.UTC(year, month - 1, day, 0, 0, 0),
    );
    const dayEnd = new Date(
      Date.UTC(year, month - 1, day, 23, 59, 59),
    );

    // Query FreeBusy for all members' calendars
    const allBusySlots: { start: Date; end: Date }[] = [];

    for (const member of members) {
      try {
        const calendarClient = await getCalendarClient(member.googleAccountId);
        const busySlots = await getFreeBusy(
          calendarClient,
          [member.calendarId],
          dayStart,
          dayEnd,
        );
        allBusySlots.push(...busySlots);
      } catch (err) {
        console.error(
          `FreeBusy error for account ${member.googleAccountId}:`,
          err,
        );
        // Continue with other members — one failure shouldn't block availability
      }
    }

    // Generate available slots
    const slots = generateAvailableSlots(
      date,
      duration,
      project.timezone,
      allBusySlots,
      workingHours,
      project.bufferMinutes,
    );

    return NextResponse.json({
      slots: slots.map((s) => ({
        start: s.start.toISOString(),
        end: s.end.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Availability error:", error);
    return NextResponse.json(
      { error: "Failed to fetch availability" },
      { status: 500 },
    );
  }
}
