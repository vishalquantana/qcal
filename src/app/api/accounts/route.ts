import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const accounts = await db
    .select({
      id: googleAccounts.id,
      googleEmail: googleAccounts.googleEmail,
      calendarId: googleAccounts.calendarId,
      isPrimary: googleAccounts.isPrimary,
      createdAt: googleAccounts.createdAt,
    })
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, user.id));

  return NextResponse.json({ accounts });
}
