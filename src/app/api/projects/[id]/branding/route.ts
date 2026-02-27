import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, projectBranding, projectMembers } from "@/lib/db/schema";

type RouteContext = { params: Promise<{ id: string }> };

// ---------------------------------------------------------------------------
// GET /api/projects/[id]/branding — return current branding for the project
// ---------------------------------------------------------------------------
export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify the user is a member of the project
    const [membership] = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, id),
          eq(projectMembers.userId, user.id),
        ),
      )
      .limit(1);

    if (!membership) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 },
      );
    }

    const [branding] = await db
      .select()
      .from(projectBranding)
      .where(eq(projectBranding.projectId, id))
      .limit(1);

    return NextResponse.json(
      branding || {
        projectId: id,
        primaryColor: "#2563eb",
        logoUrl: null,
        bannerUrl: null,
        customText: null,
      },
    );
  } catch (error) {
    console.error("Branding GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch branding" },
      { status: 500 },
    );
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/projects/[id]/branding — update branding (owner only)
// ---------------------------------------------------------------------------
export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify user is the owner of this project
    const [project] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, id), eq(projects.ownerId, user.id)))
      .limit(1);

    if (!project) {
      return NextResponse.json(
        { error: "Project not found or you are not the owner" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const { primaryColor, customText, logoUrl, bannerUrl } = body as {
      primaryColor?: string;
      customText?: string;
      logoUrl?: string | null;
      bannerUrl?: string | null;
    };

    // Validate primaryColor if provided (hex color)
    if (primaryColor !== undefined) {
      if (
        typeof primaryColor !== "string" ||
        !/^#[0-9a-fA-F]{6}$/.test(primaryColor)
      ) {
        return NextResponse.json(
          { error: "Primary color must be a valid hex color (e.g. #2563eb)" },
          { status: 400 },
        );
      }
    }

    // Validate customText if provided
    if (customText !== undefined && customText !== null) {
      if (typeof customText !== "string") {
        return NextResponse.json(
          { error: "Custom text must be a string" },
          { status: 400 },
        );
      }
    }

    // Validate logoUrl if provided
    if (logoUrl !== undefined && logoUrl !== null) {
      if (typeof logoUrl !== "string") {
        return NextResponse.json(
          { error: "Logo URL must be a string" },
          { status: 400 },
        );
      }
    }

    // Validate bannerUrl if provided
    if (bannerUrl !== undefined && bannerUrl !== null) {
      if (typeof bannerUrl !== "string") {
        return NextResponse.json(
          { error: "Banner URL must be a string" },
          { status: 400 },
        );
      }
    }

    // Build the updates object
    const updates: Record<string, unknown> = {};
    if (primaryColor !== undefined) updates.primaryColor = primaryColor;
    if (customText !== undefined) updates.customText = customText;
    if (logoUrl !== undefined) updates.logoUrl = logoUrl;
    if (bannerUrl !== undefined) updates.bannerUrl = bannerUrl;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No fields to update" },
        { status: 400 },
      );
    }

    // Check if branding record exists
    const [existing] = await db
      .select()
      .from(projectBranding)
      .where(eq(projectBranding.projectId, id))
      .limit(1);

    let result;
    if (existing) {
      // Update existing branding
      [result] = await db
        .update(projectBranding)
        .set(updates)
        .where(eq(projectBranding.projectId, id))
        .returning();
    } else {
      // Insert new branding record
      [result] = await db
        .insert(projectBranding)
        .values({
          projectId: id,
          primaryColor: (primaryColor as string) ?? "#2563eb",
          customText: (customText as string) ?? null,
          logoUrl: (logoUrl as string) ?? null,
          bannerUrl: (bannerUrl as string) ?? null,
        })
        .returning();
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Branding PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update branding" },
      { status: 500 },
    );
  }
}
