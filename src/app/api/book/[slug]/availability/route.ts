import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  projects,
  projectMembers,
  googleAccounts,
  projectWorkingHours,
  memberBlockingCalendars,
} from "@/lib/db/schema";
import { getCalendarClient, getFreeBusy } from "@/lib/google/calendar";
import {
  generateAvailableSlots,
  DEFAULT_WORKING_HOURS,
  type WorkingHoursConfig,
} from "@/lib/availability";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;

    // Rate limit: 30 availability checks per IP per minute
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const rl = rateLimit(`avail:${ip}`, 30, 60_000);
    if (!rl.success) return rateLimitResponse();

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

    // Get all project members
    const members = await db
      .select({
        memberId: projectMembers.id,
        googleAccountId: projectMembers.googleAccountId,
      })
      .from(projectMembers)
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
    const dayStart = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
    const dayEnd = new Date(Date.UTC(year, month - 1, day, 23, 59, 59));

    // Query FreeBusy for all members' blocking calendars
    const allBusySlots: { start: Date; end: Date }[] = [];

    for (const member of members) {
      // Get blocking calendars for this member
      const blockingCals = await db
        .select()
        .from(memberBlockingCalendars)
        .where(eq(memberBlockingCalendars.projectMemberId, member.memberId));

      if (blockingCals.length > 0) {
        // Group by google account
        const byAccount = new Map<string, string[]>();
        for (const bc of blockingCals) {
          const existing = byAccount.get(bc.googleAccountId) ?? [];
          existing.push(bc.calendarId);
          byAccount.set(bc.googleAccountId, existing);
        }

        for (const [accountId, calendarIds] of byAccount) {
          try {
            const calendarClient = await getCalendarClient(accountId);
            const busySlots = await getFreeBusy(
              calendarClient,
              calendarIds,
              dayStart,
              dayEnd,
            );
            allBusySlots.push(...busySlots);
          } catch (err) {
            logger.error("FreeBusy query failed", {
              googleAccountId: accountId,
              error: String(err),
            });
          }
        }
      } else {
        // Fallback: use the member's insertion account + primary calendar
        try {
          const [account] = await db
            .select()
            .from(googleAccounts)
            .where(eq(googleAccounts.id, member.googleAccountId))
            .limit(1);

          if (account) {
            const calendarClient = await getCalendarClient(account.id);
            const busySlots = await getFreeBusy(
              calendarClient,
              [account.calendarId],
              dayStart,
              dayEnd,
            );
            allBusySlots.push(...busySlots);
          }
        } catch (err) {
          logger.error("FreeBusy query failed (fallback)", {
            googleAccountId: member.googleAccountId,
            error: String(err),
          });
        }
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
    logger.error("Availability fetch failed", { error: String(error) });
    return NextResponse.json(
      { error: "Failed to fetch availability" },
      { status: 500 },
    );
  }
}
