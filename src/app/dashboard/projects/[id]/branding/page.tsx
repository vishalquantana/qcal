import { redirect, notFound } from "next/navigation";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, projectBranding, projectMembers } from "@/lib/db/schema";
import { BrandingEditorClient } from "./branding-editor-client";

interface BrandingPageProps {
  params: Promise<{ id: string }>;
}

export default async function BrandingPage({ params }: BrandingPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  // Find the project
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);

  if (!project) {
    notFound();
  }

  // Verify user is a member
  const [membership] = await db
    .select()
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, project.id),
        eq(projectMembers.userId, user.id),
      ),
    )
    .limit(1);

  if (!membership) {
    notFound();
  }

  // Get existing branding
  const [branding] = await db
    .select()
    .from(projectBranding)
    .where(eq(projectBranding.projectId, project.id))
    .limit(1);

  const isOwner = membership.role === "owner";

  return (
    <BrandingEditorClient
      projectId={project.id}
      projectName={project.name}
      branding={
        branding || {
          projectId: project.id,
          primaryColor: "#2563eb",
          logoUrl: null,
          bannerUrl: null,
          customText: null,
        }
      }
      isOwner={isOwner}
    />
  );
}
