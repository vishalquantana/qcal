import { redirect, notFound } from "next/navigation";
import { eq, and, asc } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, bookingFormFields, projectMembers } from "@/lib/db/schema";
import { FormFieldsEditorClient } from "./form-fields-editor-client";

interface FormPageProps {
  params: Promise<{ id: string }>;
}

// Implicit fields that are always present
const IMPLICIT_FIELDS = [
  { id: "__name", label: "Name", type: "text" as const, required: 1, sortOrder: -2 },
  { id: "__email", label: "Email", type: "email" as const, required: 1, sortOrder: -1 },
];

export default async function FormPage({ params }: FormPageProps) {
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

  // Get existing custom fields
  const customFields = await db
    .select()
    .from(bookingFormFields)
    .where(eq(bookingFormFields.projectId, project.id))
    .orderBy(asc(bookingFormFields.sortOrder));

  const isOwner = membership.role === "owner";

  return (
    <FormFieldsEditorClient
      projectId={project.id}
      projectName={project.name}
      fields={[...IMPLICIT_FIELDS, ...customFields]}
      isOwner={isOwner}
    />
  );
}
