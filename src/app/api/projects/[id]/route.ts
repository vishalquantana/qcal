import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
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
    const { name, slug, durations, timezone, availabilityWindow, bufferMinutes } =
      body as {
        name?: string;
        slug?: string;
        durations?: number[];
        timezone?: string;
        availabilityWindow?: number;
        bufferMinutes?: number;
      };

    const updates: Record<string, unknown> = {};

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length === 0) {
        return NextResponse.json(
          { error: "Name must be a non-empty string" },
          { status: 400 }
        );
      }
      updates.name = name.trim();
    }

    if (slug !== undefined) {
      if (typeof slug !== "string") {
        return NextResponse.json(
          { error: "Slug must be a string" },
          { status: 400 }
        );
      }
      const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
      if (!slugRegex.test(slug)) {
        return NextResponse.json(
          {
            error:
              "Slug must be URL-friendly (lowercase letters, numbers, and hyphens only)",
          },
          { status: 400 }
        );
      }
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
      if (!Array.isArray(durations) || durations.length === 0) {
        return NextResponse.json(
          { error: "At least one duration is required" },
          { status: 400 }
        );
      }
      if (!durations.every((d) => typeof d === "number" && d > 0)) {
        return NextResponse.json(
          { error: "Durations must be positive numbers" },
          { status: 400 }
        );
      }
      updates.durations = JSON.stringify(durations);
    }

    if (timezone !== undefined) {
      if (typeof timezone !== "string") {
        return NextResponse.json(
          { error: "Timezone must be a string" },
          { status: 400 }
        );
      }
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
      if (typeof availabilityWindow !== "number" || availabilityWindow < 1) {
        return NextResponse.json(
          { error: "Availability window must be a positive number" },
          { status: 400 }
        );
      }
      updates.availabilityWindow = availabilityWindow;
    }

    if (bufferMinutes !== undefined) {
      if (typeof bufferMinutes !== "number" || bufferMinutes < 0) {
        return NextResponse.json(
          { error: "Buffer minutes must be a non-negative number" },
          { status: 400 }
        );
      }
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

    // 4. Delete working hours (need to get member IDs first)
    const members = await db
      .select({ id: projectMembers.id })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, id));

    for (const member of members) {
      await db
        .delete(projectWorkingHours)
        .where(eq(projectWorkingHours.projectMemberId, member.id));
    }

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
