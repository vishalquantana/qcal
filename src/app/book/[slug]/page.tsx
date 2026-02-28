import { eq, count } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import {
  projects,
  projectBranding,
  projectMembers,
  bookingFormFields,
} from "@/lib/db/schema";
import { BookingClient } from "./booking-client";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);

  if (!project) return { title: "Not Found" };

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://qcal.app";

  return {
    title: `Book a meeting — ${project.name}`,
    description: `Schedule a meeting with ${project.name} via qcal.`,
    openGraph: {
      title: `Book a meeting — ${project.name}`,
      description: `Schedule a meeting with ${project.name} via qcal.`,
      url: `${appUrl}/book/${slug}`,
      siteName: "qcal",
      type: "website",
    },
    twitter: {
      card: "summary",
      title: `Book a meeting — ${project.name}`,
      description: `Schedule a meeting with ${project.name} via qcal.`,
    },
  };
}

export default async function BookingPage({ params }: PageProps) {
  const { slug } = await params;

  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.slug, slug))
    .limit(1);

  if (!project) notFound();

  const [branding] = await db
    .select()
    .from(projectBranding)
    .where(eq(projectBranding.projectId, project.id))
    .limit(1);

  const [memberCountResult] = await db
    .select({ count: count() })
    .from(projectMembers)
    .where(eq(projectMembers.projectId, project.id));

  const customFields = await db
    .select()
    .from(bookingFormFields)
    .where(eq(bookingFormFields.projectId, project.id))
    .orderBy(bookingFormFields.sortOrder);

  return (
    <BookingClient
      project={{
        name: project.name,
        slug: project.slug,
        durations: JSON.parse(project.durations),
        timezone: project.timezone,
        availabilityWindow: project.availabilityWindow,
      }}
      branding={
        branding ?? {
          projectId: project.id,
          primaryColor: "#2563eb",
          logoUrl: null,
          bannerUrl: null,
          customText: null,
        }
      }
      memberCount={memberCountResult.count}
      customFields={customFields.map((f) => ({
        id: f.id,
        label: f.label,
        type: f.type,
        required: f.required === 1,
      }))}
    />
  );
}
