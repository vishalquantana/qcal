import { redirect, notFound } from "next/navigation";
import { eq, and, count, gt, sql } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  projects,
  projectBranding,
  projectMembers,
  bookings,
} from "@/lib/db/schema";
import { ProjectDetailClient } from "./project-detail-client";

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  // Try to find by ID first, then by slug
  let [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);

  if (!project) {
    // Try slug lookup
    [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, id))
      .limit(1);
  }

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
        eq(projectMembers.userId, user.id)
      )
    )
    .limit(1);

  if (!membership) {
    notFound();
  }

  // Get branding
  const [branding] = await db
    .select()
    .from(projectBranding)
    .where(eq(projectBranding.projectId, project.id))
    .limit(1);

  // Get members with count
  const [memberCountResult] = await db
    .select({ memberCount: count() })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, project.id));

  // Get upcoming bookings count (use sql for current unix timestamp to avoid impure Date.now())
  const [upcomingResult] = await db
    .select({ upcomingCount: count() })
    .from(bookings)
    .where(
      and(
        eq(bookings.projectId, project.id),
        eq(bookings.status, "confirmed"),
        gt(bookings.startTime, sql`(strftime('%s', 'now'))`)
      )
    );

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return (
    <ProjectDetailClient
      project={{
        ...project,
        durations: JSON.parse(project.durations) as number[],
      }}
      branding={branding || null}
      memberCount={memberCountResult.memberCount}
      upcomingBookingsCount={upcomingResult.upcomingCount}
      bookingUrl={`${appUrl}/book/${project.slug}`}
      isOwner={membership.role === "owner"}
    />
  );
}
