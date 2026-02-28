import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users, projects, projectMembers, googleAccounts } from "@/lib/db/schema";

const updateSettingsSchema = z.object({
  timezone: z.string().min(1, "Timezone is required").max(100).optional(),
  syncEnabled: z.boolean().optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const updates: Record<string, unknown> = {};

    // Handle timezone update
    if (parsed.data.timezone !== undefined) {
      const { timezone } = parsed.data;

      // Validate that the timezone is a valid IANA timezone
      try {
        Intl.DateTimeFormat(undefined, { timeZone: timezone });
      } catch {
        return NextResponse.json(
          { error: "Invalid timezone identifier" },
          { status: 400 },
        );
      }

      updates.timezone = timezone;

      // Check if this is first onboarding (user has no timezone yet)
      const isOnboarding = !user.timezone;

      await db
        .update(users)
        .set({ timezone })
        .where(eq(users.id, user.id));

      // Create a default project for new users during onboarding
      if (isOnboarding) {
        const existingProjects = await db
          .select({ id: projects.id })
          .from(projects)
          .where(eq(projects.ownerId, user.id))
          .limit(1);

        if (existingProjects.length === 0) {
          let slug = `${user.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-meetings`;

          // Handle slug collision by appending a short random suffix
          const [slugExists] = await db
            .select({ id: projects.id })
            .from(projects)
            .where(eq(projects.slug, slug))
            .limit(1);

          if (slugExists) {
            const suffix = Math.random().toString(36).slice(2, 6);
            slug = `${slug}-${suffix}`;
          }

          const [newProject] = await db
            .insert(projects)
            .values({
              ownerId: user.id,
              name: "My Meetings",
              slug,
              timezone,
              availabilityWindow: 14,
              bufferMinutes: 5,
            })
            .returning();

          // Add the user as owner member
          const [googleAccount] = await db
            .select()
            .from(googleAccounts)
            .where(eq(googleAccounts.userId, user.id))
            .limit(1);

          if (googleAccount) {
            await db.insert(projectMembers).values({
              projectId: newProject.id,
              userId: user.id,
              googleAccountId: googleAccount.id,
              role: "owner",
            });
          }
        }
      }
    }

    // Handle syncEnabled update
    if (parsed.data.syncEnabled !== undefined) {
      await db
        .update(users)
        .set({ syncEnabled: parsed.data.syncEnabled ? 1 : 0 })
        .where(eq(users.id, user.id));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Settings update error:", error);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 },
    );
  }
}
