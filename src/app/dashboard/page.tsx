import Link from "next/link";
import { redirect } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { Plus, LayoutGrid, Mail } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, projectMembers, invites, users } from "@/lib/db/schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Fetch projects where the user is a member
  const memberships = await db
    .select({
      project: projects,
      role: projectMembers.role,
    })
    .from(projectMembers)
    .innerJoin(projects, eq(projectMembers.projectId, projects.id))
    .where(eq(projectMembers.userId, user.id));

  // Fetch pending invites for this user
  const pendingInvites = await db
    .select({
      id: invites.id,
      token: invites.token,
      projectName: projects.name,
      inviterName: users.name,
    })
    .from(invites)
    .innerJoin(projects, eq(invites.projectId, projects.id))
    .innerJoin(users, eq(projects.ownerId, users.id))
    .where(
      and(eq(invites.email, user.email), eq(invites.status, "pending")),
    );

  // For each project, get the member count
  const projectsWithCounts = await Promise.all(
    memberships.map(async (m) => {
      const members = await db
        .select()
        .from(projectMembers)
        .where(eq(projectMembers.projectId, m.project.id));
      return {
        ...m.project,
        role: m.role,
        memberCount: members.length,
      };
    })
  );

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
        <Button asChild>
          <Link href="/dashboard/projects/new">
            <Plus />
            New Project
          </Link>
        </Button>
      </div>

      {pendingInvites.length > 0 && (
        <div className="mb-6 space-y-3">
          {pendingInvites.map((invite) => (
            <Card key={invite.id} className="border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950">
              <CardContent className="flex items-center justify-between py-4">
                <div className="flex items-center gap-3">
                  <Mail className="size-5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <p className="text-sm font-medium">
                      <strong>{invite.inviterName}</strong> invited you to join{" "}
                      <strong>{invite.projectName}</strong>
                    </p>
                  </div>
                </div>
                <Button size="sm" asChild>
                  <Link href={`/invite/${invite.token}`}>View Invite</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {projectsWithCounts.length === 0 ? (
        <Card className="flex flex-col items-center justify-center py-16">
          <LayoutGrid className="text-muted-foreground mb-4 size-12" />
          <p className="text-muted-foreground mb-4 text-lg">
            No projects yet
          </p>
          <Button asChild>
            <Link href="/dashboard/projects/new">
              <Plus />
              Create Your First Project
            </Link>
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projectsWithCounts.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/projects/${project.slug}`}
            >
              <Card className="transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <CardTitle>{project.name}</CardTitle>
                    <Badge variant="secondary">{project.role}</Badge>
                  </div>
                  <CardDescription>
                    /{project.slug} &middot;{" "}
                    {project.memberCount}{" "}
                    {project.memberCount === 1 ? "member" : "members"}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
