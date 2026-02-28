import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts, projectMembers } from "@/lib/db/schema";

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  // Find the account
  const [account] = await db
    .select()
    .from(googleAccounts)
    .where(
      and(eq(googleAccounts.id, id), eq(googleAccounts.userId, user.id)),
    )
    .limit(1);

  if (!account) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  // Cannot unlink the primary account
  if (account.isPrimary) {
    return NextResponse.json(
      { error: "Cannot unlink your primary account" },
      { status: 400 },
    );
  }

  // Check if any project uses this account for event insertion
  const [dependentMember] = await db
    .select({ id: projectMembers.id })
    .from(projectMembers)
    .where(eq(projectMembers.googleAccountId, id))
    .limit(1);

  if (dependentMember) {
    return NextResponse.json(
      {
        error:
          "This account is used for event insertion in a project. Reassign it first.",
      },
      { status: 400 },
    );
  }

  await db.delete(googleAccounts).where(eq(googleAccounts.id, id));

  return NextResponse.json({ success: true });
}
