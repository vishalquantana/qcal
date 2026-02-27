import { NextRequest, NextResponse } from "next/server";
import { eq, and, count } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  projects,
  projectBranding,
  projectMembers,
  googleAccounts,
} from "@/lib/db/schema";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get projects where user is a member
    const memberships = await db
      .select({
        project: projects,
        role: projectMembers.role,
      })
      .from(projectMembers)
      .innerJoin(projects, eq(projectMembers.projectId, projects.id))
      .where(eq(projectMembers.userId, user.id));

    // Get member count for each project
    const projectsWithCounts = await Promise.all(
      memberships.map(async (m) => {
        const [result] = await db
          .select({ memberCount: count() })
          .from(projectMembers)
          .where(eq(projectMembers.projectId, m.project.id));
        return {
          ...m.project,
          durations: JSON.parse(m.project.durations),
          role: m.role,
          memberCount: result.memberCount,
        };
      })
    );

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
    const {
      name,
      slug,
      durations = [30],
      timezone,
      availabilityWindow = 14,
      bufferMinutes = 0,
      googleAccountId,
    } = body as {
      name?: string;
      slug?: string;
      durations?: number[];
      timezone?: string;
      availabilityWindow?: number;
      bufferMinutes?: number;
      googleAccountId?: string;
    };

    // Validate required fields
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    if (!slug || typeof slug !== "string") {
      return NextResponse.json(
        { error: "Slug is required" },
        { status: 400 }
      );
    }

    // Validate slug format (URL-friendly)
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

    if (!timezone || typeof timezone !== "string") {
      return NextResponse.json(
        { error: "Timezone is required" },
        { status: 400 }
      );
    }

    // Validate timezone
    try {
      Intl.DateTimeFormat(undefined, { timeZone: timezone });
    } catch {
      return NextResponse.json(
        { error: "Invalid timezone identifier" },
        { status: 400 }
      );
    }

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

    if (typeof availabilityWindow !== "number" || availabilityWindow < 1) {
      return NextResponse.json(
        { error: "Availability window must be a positive number" },
        { status: 400 }
      );
    }

    if (typeof bufferMinutes !== "number" || bufferMinutes < 0) {
      return NextResponse.json(
        { error: "Buffer minutes must be a non-negative number" },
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
