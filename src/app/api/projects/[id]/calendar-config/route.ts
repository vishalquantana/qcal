import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { z } from "zod/v4";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import {
  projectMembers,
  googleAccounts,
  memberBlockingCalendars,
} from "@/lib/db/schema";
import { getCalendarClient, listCalendarsForAccount } from "@/lib/google/calendar";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await context.params;

  // Find current user's membership in this project
  const [member] = await db
    .select()
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, user.id),
      ),
    )
    .limit(1);

  if (!member) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  // Get blocking calendars for this member
  const blocking = await db
    .select()
    .from(memberBlockingCalendars)
    .where(eq(memberBlockingCalendars.projectMemberId, member.id));

  // Get all user's Google accounts
  const accounts = await db
    .select({
      id: googleAccounts.id,
      googleEmail: googleAccounts.googleEmail,
    })
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, user.id));

  // Fetch sub-calendars from each account
  const accountCalendars: {
    accountId: string;
    accountEmail: string;
    calendars: { id: string; summary: string; primary: boolean }[];
  }[] = [];

  for (const account of accounts) {
    try {
      const client = await getCalendarClient(account.id);
      const cals = await listCalendarsForAccount(client);
      accountCalendars.push({
        accountId: account.id,
        accountEmail: account.googleEmail,
        calendars: cals.map((c) => ({
          id: c.id ?? "primary",
          summary: c.summary ?? "Unnamed",
          primary: c.primary === true,
        })),
      });
    } catch {
      accountCalendars.push({
        accountId: account.id,
        accountEmail: account.googleEmail,
        calendars: [],
      });
    }
  }

  return NextResponse.json({
    insertionAccountId: member.googleAccountId,
    blockingCalendars: blocking.map((b) => ({
      googleAccountId: b.googleAccountId,
      calendarId: b.calendarId,
    })),
    accounts: accountCalendars,
  });
}

const putSchema = z.object({
  insertionAccountId: z.string(),
  blockingCalendars: z.array(
    z.object({
      googleAccountId: z.string(),
      calendarId: z.string(),
    }),
  ),
});

export async function PUT(request: NextRequest, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await context.params;

  const body = await request.json();
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  }

  const { insertionAccountId, blockingCalendars } = parsed.data;

  // Find current user's membership
  const [member] = await db
    .select()
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, user.id),
      ),
    )
    .limit(1);

  if (!member) {
    return NextResponse.json({ error: "Not a member" }, { status: 403 });
  }

  // Verify the insertion account belongs to this user
  const [insertionAccount] = await db
    .select()
    .from(googleAccounts)
    .where(
      and(
        eq(googleAccounts.id, insertionAccountId),
        eq(googleAccounts.userId, user.id),
      ),
    )
    .limit(1);

  if (!insertionAccount) {
    return NextResponse.json(
      { error: "Invalid insertion account" },
      { status: 400 },
    );
  }

  // Update insertion account
  await db
    .update(projectMembers)
    .set({ googleAccountId: insertionAccountId })
    .where(eq(projectMembers.id, member.id));

  // Replace blocking calendars
  await db
    .delete(memberBlockingCalendars)
    .where(eq(memberBlockingCalendars.projectMemberId, member.id));

  if (blockingCalendars.length > 0) {
    await db.insert(memberBlockingCalendars).values(
      blockingCalendars.map((bc) => ({
        projectMemberId: member.id,
        googleAccountId: bc.googleAccountId,
        calendarId: bc.calendarId,
      })),
    );
  }

  return NextResponse.json({ success: true });
}
