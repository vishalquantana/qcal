import { NextRequest, NextResponse } from "next/server";
import { eq, and, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  projects,
  projectBranding,
  projectMembers,
  projectWorkingHours,
  bookingFormFields,
  bookings,
  invites,
} from "@/lib/db/schema";

const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60).optional(),
  durations: z.array(z.number().int().positive()).min(1).optional(),
  timezone: z.string().min(1).max(100).optional(),
  availabilityWindow: z.number().int().min(1).optional(),
  bufferMinutes: z.number().int().min(0).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify user is a member of this project
    const [membership] = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, id),
          eq(projectMembers.userId, user.id)
        )
      )
      .limit(1);

    if (!membership) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 }
      );
    }

    // Fetch project with branding
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, id))
      .limit(1);

    if (!project) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 }
      );
    }

    const [branding] = await db
      .select()
      .from(projectBranding)
      .where(eq(projectBranding.projectId, id))
      .limit(1);

    const members = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.projectId, id));

    const formFields = await db
      .select()
      .from(bookingFormFields)
      .where(eq(bookingFormFields.projectId, id));

    return NextResponse.json({
      ...project,
      durations: JSON.parse(project.durations),
      branding: branding || null,
      members,
      formFields,
    });
  } catch (error) {
    console.error("Project GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch project" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify user is the owner
    const [project] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
      .limit(1);

    if (!project) {
      return NextResponse.json(
        { error: "Project not found or you are not the owner" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }
    const { name, slug, durations, timezone, availabilityWindow, bufferMinutes } = parsed.data;

    const updates: Record<string, unknown> = {};

    if (name !== undefined) {
      updates.name = name.trim();
    }

    if (slug !== undefined) {
      // Check uniqueness if slug changed
      if (slug !== project.slug) {
        const [existing] = await db
          .select()
          .from(projects)
          .where(eq(projects.slug, slug))
          .limit(1);
        if (existing) {
          return NextResponse.json(
            { error: "A project with this slug already exists" },
            { status: 409 }
          );
        }
      }
      updates.slug = slug;
    }

    if (durations !== undefined) {
      updates.durations = JSON.stringify(durations);
    }

    if (timezone !== undefined) {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: timezone });
      } catch {
        return NextResponse.json(
          { error: "Invalid timezone identifier" },
          { status: 400 }
        );
      }
      updates.timezone = timezone;
    }

    if (availabilityWindow !== undefined) {
      updates.availabilityWindow = availabilityWindow;
    }

    if (bufferMinutes !== undefined) {
      updates.bufferMinutes = bufferMinutes;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(projects)
      .set(updates)
      .where(eq(projects.id, id))
      .returning();

    return NextResponse.json({
      ...updated,
      durations: JSON.parse(updated.durations),
    });
  } catch (error) {
    console.error("Project PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update project" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify user is the owner
    const [project] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
      .limit(1);

    if (!project) {
      return NextResponse.json(
        { error: "Project not found or you are not the owner" },
        { status: 404 }
      );
    }

    // Delete all related records
    // 1. Delete invites
    await db.delete(invites).where(eq(invites.projectId, id));

    // 2. Delete bookings
    await db.delete(bookings).where(eq(bookings.projectId, id));

    // 3. Delete form fields
    await db
      .delete(bookingFormFields)
      .where(eq(bookingFormFields.projectId, id));

    // 4. Delete working hours for all project members (single query via subquery)
    await db.delete(projectWorkingHours).where(
      sql`${projectWorkingHours.projectMemberId} IN (SELECT id FROM project_members WHERE project_id = ${id})`,
    );

    // 5. Delete project members
    await db
      .delete(projectMembers)
      .where(eq(projectMembers.projectId, id));

    // 6. Delete branding
    await db
      .delete(projectBranding)
      .where(eq(projectBranding.projectId, id));

    // 7. Delete the project itself
    await db.delete(projects).where(eq(projects.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Project DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 }
    );
  }
}
