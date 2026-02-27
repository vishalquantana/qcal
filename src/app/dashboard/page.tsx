import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { Plus, LayoutGrid } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, projectMembers } from "@/lib/db/schema";
import { Button } from "@/components/ui/button";
import {
  Card,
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
