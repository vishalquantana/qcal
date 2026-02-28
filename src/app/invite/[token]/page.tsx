import { redirect } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { invites, projects, users } from "@/lib/db/schema";
import { InviteClient } from "./invite-client";

interface InvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitePage({ params }: InvitePageProps) {
  const user = await getCurrentUser();
  const { token } = await params;

  // Find the invite
  const [invite] = await db
    .select({
      id: invites.id,
      email: invites.email,
      status: invites.status,
      token: invites.token,
      projectId: invites.projectId,
      projectName: projects.name,
      projectSlug: projects.slug,
    })
    .from(invites)
    .innerJoin(projects, eq(invites.projectId, projects.id))
    .where(eq(invites.token, token))
    .limit(1);

  if (!invite) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
        <div className="w-full max-w-md rounded-lg border bg-white p-8 text-center shadow-sm dark:bg-zinc-900">
          <h2 className="text-xl font-bold">Invite Not Found</h2>
          <p className="text-muted-foreground mt-2 text-sm">
            This invite link is invalid or has expired.
          </p>
        </div>
      </div>
    );
  }

  if (invite.status === "accepted") {
    redirect(`/dashboard/projects/${invite.projectSlug}`);
  }

  // Get the inviter (project owner)
  const [project] = await db
    .select({ ownerId: projects.ownerId })
    .from(projects)
    .where(eq(projects.id, invite.projectId))
    .limit(1);

  let inviterName = "Someone";
  if (project) {
    const [owner] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, project.ownerId))
      .limit(1);
    if (owner) inviterName = owner.name;
  }

  // If not logged in, redirect to login with return URL
  if (!user) {
    const returnUrl = encodeURIComponent(`/invite/${token}`);
    redirect(`/login?returnUrl=${returnUrl}`);
  }

  // Check email match
  const emailMatch = user.email === invite.email;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <InviteClient
        token={invite.token}
        projectName={invite.projectName}
        inviterName={inviterName}
        inviteEmail={invite.email}
        userEmail={user.email}
        emailMatch={emailMatch}
      />
    </div>
  );
}
