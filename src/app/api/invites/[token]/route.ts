import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  invites,
  projects,
  projectMembers,
  googleAccounts,
} from "@/lib/db/schema";

type RouteContext = { params: Promise<{ token: string }> };

// POST /api/invites/[token] — accept an invite
export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { token } = await context.params;

    // Find the invite
    const [invite] = await db
      .select()
      .from(invites)
      .where(and(eq(invites.token, token), eq(invites.status, "pending")))
      .limit(1);

    if (!invite) {
      return NextResponse.json(
        { error: "Invite not found or already used" },
        { status: 404 },
      );
    }

    // Verify the user's email matches the invite
    if (invite.email !== user.email) {
      return NextResponse.json(
        { error: "This invite was sent to a different email address" },
        { status: 403 },
      );
    }

    // Check if already a member
    const [existingMember] = await db
      .select()
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, invite.projectId),
          eq(projectMembers.userId, user.id),
        ),
      )
      .limit(1);

    // Look up project slug for redirect
    const [project] = await db
      .select({ slug: projects.slug })
      .from(projects)
      .where(eq(projects.id, invite.projectId))
      .limit(1);

    if (existingMember) {
      // Mark invite as accepted anyway
      await db
        .update(invites)
        .set({ status: "accepted" })
        .where(eq(invites.id, invite.id));

      return NextResponse.json({ success: true, projectId: invite.projectId, projectSlug: project?.slug });
    }

    // Get user's first google account
    const [googleAccount] = await db
      .select()
      .from(googleAccounts)
      .where(eq(googleAccounts.userId, user.id))
      .limit(1);

    if (!googleAccount) {
      return NextResponse.json(
        { error: "No Google account linked. Please link a Google account first." },
        { status: 400 },
      );
    }

    // Add user as member
    await db.insert(projectMembers).values({
      projectId: invite.projectId,
      userId: user.id,
      googleAccountId: googleAccount.id,
      role: "member",
    });

    // Mark invite as accepted
    await db
      .update(invites)
      .set({ status: "accepted" })
      .where(eq(invites.id, invite.id));

    return NextResponse.json(
      { success: true, projectId: invite.projectId, projectSlug: project?.slug },
      { status: 201 },
    );
  } catch (error) {
    console.error("Invite accept error:", error);
    return NextResponse.json(
      { error: "Failed to accept invite" },
      { status: 500 },
    );
  }
}
