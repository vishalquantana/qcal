import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  projectMembers,
  projectWorkingHours,
} from "@/lib/db/schema";

type RouteContext = { params: Promise<{ id: string }> };

const workingHourEntry = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
});

const updateWorkingHoursSchema = z.object({
  hours: z.array(workingHourEntry),
});

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: projectId } = await context.params;

    const [membership] = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return NextResponse.json(
        { error: "Not a member of this project" },
        { status: 403 },
      );
    }

    const hours = await db
      .select({
        dayOfWeek: projectWorkingHours.dayOfWeek,
        startTime: projectWorkingHours.startTime,
        endTime: projectWorkingHours.endTime,
      })
      .from(projectWorkingHours)
      .where(eq(projectWorkingHours.projectMemberId, membership.id));

    return NextResponse.json({ hours });
  } catch (error) {
    console.error("Working hours GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch working hours" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: projectId } = await context.params;

    const [membership] = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projectId),
          eq(projectMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return NextResponse.json(
        { error: "Not a member of this project" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = updateWorkingHoursSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    // Delete existing working hours for this member
    await db
      .delete(projectWorkingHours)
      .where(eq(projectWorkingHours.projectMemberId, membership.id));

    // Insert new working hours
    if (parsed.data.hours.length > 0) {
      await db.insert(projectWorkingHours).values(
        parsed.data.hours.map((h) => ({
          projectMemberId: membership.id,
          dayOfWeek: h.dayOfWeek,
          startTime: h.startTime,
          endTime: h.endTime,
        })),
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Working hours PUT error:", error);
    return NextResponse.json(
      { error: "Failed to update working hours" },
      { status: 500 },
    );
  }
}
