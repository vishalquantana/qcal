import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";
import { getCalendarClient, listCalendarsForAccount } from "@/lib/google/calendar";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const accounts = await db
    .select({
      id: googleAccounts.id,
      googleEmail: googleAccounts.googleEmail,
    })
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, user.id));

  const result: {
    accountId: string;
    accountEmail: string;
    calendars: {
      id: string;
      summary: string;
      primary: boolean;
      backgroundColor?: string;
    }[];
  }[] = [];

  for (const account of accounts) {
    try {
      const client = await getCalendarClient(account.id);
      const calendars = await listCalendarsForAccount(client);

      result.push({
        accountId: account.id,
        accountEmail: account.googleEmail,
        calendars: calendars.map((c) => ({
          id: c.id ?? "primary",
          summary: c.summary ?? "Unnamed",
          primary: c.primary === true,
          backgroundColor: c.backgroundColor ?? undefined,
        })),
      });
    } catch (err) {
      console.error(
        `Failed to fetch calendars for ${account.googleEmail}:`,
        err,
      );
      result.push({
        accountId: account.id,
        accountEmail: account.googleEmail,
        calendars: [],
      });
    }
  }

  return NextResponse.json({ accounts: result });
}
