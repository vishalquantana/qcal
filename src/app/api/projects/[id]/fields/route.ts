import { NextRequest, NextResponse } from "next/server";
import { eq, and, asc } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { projects, bookingFormFields, projectMembers } from "@/lib/db/schema";

type RouteContext = { params: Promise<{ id: string }> };

// Implicit fields that are always present (not stored in DB)
const IMPLICIT_FIELDS = [
  { id: "__name", label: "Name", type: "text" as const, required: 1, sortOrder: -2 },
  { id: "__email", label: "Email", type: "email" as const, required: 1, sortOrder: -1 },
];

const VALID_TYPES = ["text", "email", "phone", "textarea"] as const;

// ---------------------------------------------------------------------------
// GET /api/projects/[id]/fields — return form fields for the project
// ---------------------------------------------------------------------------
export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify the user is a member of the project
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

    // Fetch custom fields sorted by sortOrder
    const customFields = await db
      .select()
      .from(bookingFormFields)
      .where(eq(bookingFormFields.projectId, id))
      .orderBy(asc(bookingFormFields.sortOrder));

    // Return implicit fields first, then custom fields
    return NextResponse.json([...IMPLICIT_FIELDS, ...customFields]);
  } catch (error) {
    console.error("Fields GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch form fields" },
      { status: 500 },
    );
  }
}

// ---------------------------------------------------------------------------
// PUT /api/projects/[id]/fields — replace all custom fields (owner only)
// ---------------------------------------------------------------------------
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;

    // Verify user is the owner of this project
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

    // Validate that body is an array
    if (!Array.isArray(body)) {
      return NextResponse.json(
        { error: "Request body must be an array of fields" },
        { status: 400 },
      );
    }

    // Validate each field
    for (let i = 0; i < body.length; i++) {
      const field = body[i];

      if (!field.label || typeof field.label !== "string" || !field.label.trim()) {
        return NextResponse.json(
          { error: `Field at index ${i}: label is required` },
          { status: 400 },
        );
      }

      if (!VALID_TYPES.includes(field.type)) {
        return NextResponse.json(
          { error: `Field at index ${i}: type must be one of: ${VALID_TYPES.join(", ")}` },
          { status: 400 },
        );
      }

      if (field.sortOrder !== undefined && typeof field.sortOrder !== "number") {
        return NextResponse.json(
          { error: `Field at index ${i}: sortOrder must be a number` },
          { status: 400 },
        );
      }
    }

    // Delete all existing custom fields for this project
    await db
      .delete(bookingFormFields)
      .where(eq(bookingFormFields.projectId, id));

    // Insert the new fields
    const newFields = [];
    if (body.length > 0) {
      const toInsert = body.map(
        (field: { label: string; type: string; required?: boolean | number; sortOrder?: number }, idx: number) => ({
          projectId: id,
          label: field.label.trim(),
          type: field.type as "text" | "email" | "phone" | "textarea",
          required: field.required ? 1 : 0,
          sortOrder: field.sortOrder ?? idx,
        }),
      );

      const inserted = await db
        .insert(bookingFormFields)
        .values(toInsert)
        .returning();

      newFields.push(...inserted);
    }

    // Return implicit fields + new custom fields
    return NextResponse.json([...IMPLICIT_FIELDS, ...newFields]);
  } catch (error) {
    console.error("Fields PUT error:", error);
    return NextResponse.json(
      { error: "Failed to update form fields" },
      { status: 500 },
    );
  }
}
