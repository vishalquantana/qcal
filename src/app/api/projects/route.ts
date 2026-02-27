import { NextRequest, NextResponse } from "next/server";
import { eq, and, count, sql } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  projects,
  projectBranding,
  projectMembers,
  googleAccounts,
} from "@/lib/db/schema";

const createProjectSchema = z.object({
  name: z.string().min(1, "Name is required").max(100, "Name must be 100 characters or fewer"),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be URL-friendly (lowercase letters, numbers, and hyphens only)").max(60),
  durations: z.array(z.number().int().positive()).min(1, "At least one duration is required").default([30]),
  timezone: z.string().min(1, "Timezone is required").max(100),
  availabilityWindow: z.number().int().min(1).default(14),
  bufferMinutes: z.number().int().min(0).default(0),
  googleAccountId: z.string().optional(),
});

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get projects where user is a member, with member counts in a single query
    const memberships = await db
      .select({
        project: projects,
        role: projectMembers.role,
        memberCount: sql<number>`(SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = ${projects.id})`.as("member_count"),
      })
      .from(projectMembers)
      .innerJoin(projects, eq(projectMembers.projectId, projects.id))
      .where(eq(projectMembers.userId, user.id));

    const projectsWithCounts = memberships.map((m) => ({
      ...m.project,
      durations: JSON.parse(m.project.durations),
      role: m.role,
      memberCount: m.memberCount,
    }));

    return NextResponse.json(projectsWithCounts);
  } catch (error) {
    console.error("Projects GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }
    const { name, slug, durations, timezone, availabilityWindow, bufferMinutes, googleAccountId } = parsed.data;

    // Validate timezone
    try {
      Intl.DateTimeFormat(undefined, { timeZone: timezone });
    } catch {
      return NextResponse.json(
        { error: "Invalid timezone identifier" },
        { status: 400 }
      );
    }

    // Check slug uniqueness
    const [existingProject] = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, slug))
      .limit(1);

    if (existingProject) {
      return NextResponse.json(
        { error: "A project with this slug already exists" },
        { status: 409 }
      );
    }

    // Validate google account belongs to user
    let resolvedGoogleAccountId = googleAccountId;
    if (googleAccountId) {
      const [account] = await db
        .select()
        .from(googleAccounts)
        .where(
          and(
            eq(googleAccounts.id, googleAccountId),
            eq(googleAccounts.userId, user.id)
          )
        )
        .limit(1);

      if (!account) {
        return NextResponse.json(
          { error: "Invalid Google account" },
          { status: 400 }
        );
      }
    } else {
      // Use the user's first Google account
      const [firstAccount] = await db
        .select()
        .from(googleAccounts)
        .where(eq(googleAccounts.userId, user.id))
        .limit(1);

      if (!firstAccount) {
        return NextResponse.json(
          { error: "No Google account linked. Please link a Google account first." },
          { status: 400 }
        );
      }
      resolvedGoogleAccountId = firstAccount.id;
    }

    // Create project
    const [project] = await db
      .insert(projects)
      .values({
        ownerId: user.id,
        name: name.trim(),
        slug,
        durations: JSON.stringify(durations),
        timezone,
        availabilityWindow,
        bufferMinutes,
      })
      .returning();

    // Create project branding with defaults
    await db.insert(projectBranding).values({
      projectId: project.id,
    });

    // Create project member (owner)
    await db.insert(projectMembers).values({
      projectId: project.id,
      userId: user.id,
      googleAccountId: resolvedGoogleAccountId!,
      role: "owner",
    });

    return NextResponse.json(
      {
        ...project,
        durations: JSON.parse(project.durations),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Projects POST error:", error);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 }
    );
  }
}
