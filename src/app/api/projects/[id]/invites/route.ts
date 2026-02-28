import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import crypto from "crypto";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, projectMembers, invites, users } from "@/lib/db/schema";
import { sendInviteEmail } from "@/lib/email";

type RouteContext = { params: Promise<{ id: string }> };

const createInviteSchema = z.object({
  email: z.string().email().max(320),
});

// GET /api/projects/[id]/invites — list invites and members
export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify user is a member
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

    // Get members with user info
    const members = await db
      .select({
        id: projectMembers.id,
        role: projectMembers.role,
        userName: users.name,
        userEmail: users.email,
      })
      .from(projectMembers)
      .innerJoin(users, eq(projectMembers.userId, users.id))
      .where(eq(projectMembers.projectId, id));

    // Get pending invites
    const pendingInvites = await db
      .select()
      .from(invites)
      .where(
        and(eq(invites.projectId, id), eq(invites.status, "pending")),
      );

    return NextResponse.json({ members, invites: pendingInvites });
  } catch (error) {
    console.error("Invites GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 },
    );
  }
}

// POST /api/projects/[id]/invites — create a new invite
export async function POST(request: NextRequest, context: RouteContext) {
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
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = createInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email } = parsed.data;

    // Check if user is already a member
    const [existingMember] = await db
      .select()
      .from(projectMembers)
      .innerJoin(users, eq(projectMembers.userId, users.id))
      .where(
        and(
          eq(projectMembers.projectId, id),
          eq(users.email, email),
        ),
      )
      .limit(1);

    if (existingMember) {
      return NextResponse.json(
        { error: "User is already a member of this project" },
        { status: 409 },
      );
    }

    // Check if there's already a pending invite
    const [existingInvite] = await db
      .select()
      .from(invites)
      .where(
        and(
          eq(invites.projectId, id),
          eq(invites.email, email),
          eq(invites.status, "pending"),
        ),
      )
      .limit(1);

    if (existingInvite) {
      return NextResponse.json(
        { error: "An invite is already pending for this email" },
        { status: 409 },
      );
    }

    // Create invite with a unique token
    const token = crypto.randomBytes(32).toString("hex");

    const [invite] = await db
      .insert(invites)
      .values({
        projectId: id,
        email,
        token,
        status: "pending",
      })
      .returning();

    // Send invite email (fire-and-forget)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    sendInviteEmail({
      to: email,
      projectName: project.name,
      inviterName: user.name,
      acceptUrl: `${appUrl}/invite/${token}`,
    });

    return NextResponse.json(invite, { status: 201 });
  } catch (error) {
    console.error("Invites POST error:", error);
    return NextResponse.json(
      { error: "Failed to create invite" },
      { status: 500 },
    );
  }
}

const deleteInviteSchema = z.object({
  inviteId: z.string().min(1),
});

// DELETE /api/projects/[id]/invites — remove a pending invite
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
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = deleteInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { inviteId } = parsed.data;

    const [invite] = await db
      .select()
      .from(invites)
      .where(
        and(
          eq(invites.id, inviteId),
          eq(invites.projectId, id),
          eq(invites.status, "pending"),
        ),
      )
      .limit(1);

    if (!invite) {
      return NextResponse.json(
        { error: "Invite not found" },
        { status: 404 },
      );
    }

    await db.delete(invites).where(eq(invites.id, inviteId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Invites DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete invite" },
      { status: 500 },
    );
  }
}

// PATCH /api/projects/[id]/invites — resend an invite email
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
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = deleteInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 },
      );
    }

    const { inviteId } = parsed.data;

    const [invite] = await db
      .select()
      .from(invites)
      .where(
        and(
          eq(invites.id, inviteId),
          eq(invites.projectId, id),
          eq(invites.status, "pending"),
        ),
      )
      .limit(1);

    if (!invite) {
      return NextResponse.json(
        { error: "Invite not found" },
        { status: 404 },
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const emailResult = await sendInviteEmail({
      to: invite.email,
      projectName: project.name,
      inviterName: user.name,
      acceptUrl: `${appUrl}/invite/${invite.token}`,
    });

    if (!emailResult.success) {
      return NextResponse.json(
        { error: emailResult.error || "Failed to send email" },
        { status: 502 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Invites PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to resend invite" },
      { status: 500 },
    );
  }
}
