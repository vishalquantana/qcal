import { eq, desc } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { bookings, projects, projectMembers } from "@/lib/db/schema";
import { BookingsClient } from "./bookings-client";

export default async function BookingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Get all projects the user is a member of
  const memberships = await db
    .select({ projectId: projectMembers.projectId })
    .from(projectMembers)
    .where(eq(projectMembers.userId, user.id));

  const projectIds = memberships.map((m) => m.projectId);

  if (projectIds.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Bookings</h1>
        <p className="text-muted-foreground mt-2 text-sm">
          No projects yet. Create a project to start receiving bookings.
        </p>
      </div>
    );
  }

  // Get all bookings for these projects with project info
  const allBookings = await db
    .select({
      booking: bookings,
      projectName: projects.name,
      projectSlug: projects.slug,
    })
    .from(bookings)
    .innerJoin(projects, eq(bookings.projectId, projects.id))
    .where(
      // Use SQL IN clause for multiple project IDs
      eq(bookings.projectId, projectIds[0]), // Start with first
    )
    .orderBy(desc(bookings.startTime));

  // Actually, let's do it properly for multiple projects
  const bookingsData = [];
  for (const pid of projectIds) {
    const projectBookings = await db
      .select({
        booking: bookings,
        projectName: projects.name,
        projectSlug: projects.slug,
      })
      .from(bookings)
      .innerJoin(projects, eq(bookings.projectId, projects.id))
      .where(eq(bookings.projectId, pid))
      .orderBy(desc(bookings.startTime));
    bookingsData.push(...projectBookings);
  }

  // Sort all bookings by start time descending
  bookingsData.sort((a, b) => b.booking.startTime - a.booking.startTime);

  return (
    <BookingsClient
      bookings={bookingsData.map((b) => ({
        id: b.booking.id,
        projectName: b.projectName,
        projectSlug: b.projectSlug,
        clientName: b.booking.clientName,
        clientEmail: b.booking.clientEmail,
        startTime: b.booking.startTime,
        endTime: b.booking.endTime,
        duration: b.booking.duration,
        status: b.booking.status,
        createdAt: b.booking.createdAt?.toISOString() ?? "",
      }))}
    />
  );
}
