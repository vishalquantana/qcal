import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, projectBranding, projectMembers } from "@/lib/db/schema";

const updateBrandingSchema = z.object({
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color").optional(),
  customText: z.string().max(500, "Custom text must be 500 characters or fewer").nullable().optional(),
  logoUrl: z.string().url("Must be a valid URL").max(2048).nullable().optional(),
  bannerUrl: z.string().url("Must be a valid URL").max(2048).nullable().optional(),
});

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
    const parsed = updateBrandingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }
    const { primaryColor, customText, logoUrl, bannerUrl } = parsed.data;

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
