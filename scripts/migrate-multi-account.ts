/**
 * Data migration for multi-Google-account support.
 *
 * Run AFTER `drizzle-kit push` has applied the schema changes.
 *
 * Usage:  npx tsx scripts/migrate-multi-account.ts
 *
 * What it does:
 * 1. Sets isPrimary = 1 on all existing google_accounts rows
 * 2. For each project_member whose google account still exists,
 *    inserts a member_blocking_calendars row using the same
 *    googleAccountId + calendarId = "primary"
 */

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";

async function main() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url) {
    console.error("TURSO_DATABASE_URL is required");
    process.exit(1);
  }

  const client = createClient({ url, authToken });
  const db = drizzle(client, { schema });

  // 1. Set isPrimary = 1 on all existing google_accounts
  const accounts = await db.select().from(schema.googleAccounts);
  let updatedAccounts = 0;
  for (const account of accounts) {
    if (!account.isPrimary) {
      await db
        .update(schema.googleAccounts)
        .set({ isPrimary: 1 })
        .where(eq(schema.googleAccounts.id, account.id));
      updatedAccounts++;
    }
  }
  console.log(
    `Updated ${updatedAccounts} google_accounts to isPrimary=1 (${accounts.length} total)`,
  );

  // Build a set of existing google account IDs for FK validation
  const accountIdSet = new Set(accounts.map((a) => a.id));

  // 2. For each project_member, insert a member_blocking_calendars row
  const members = await db.select().from(schema.projectMembers);
  const existingBlocking = await db
    .select()
    .from(schema.memberBlockingCalendars);
  const existingSet = new Set(
    existingBlocking.map((b) => b.projectMemberId),
  );

  let insertedBlocking = 0;
  let skippedOrphan = 0;
  for (const member of members) {
    if (existingSet.has(member.id)) continue;

    // Skip if the referenced google account no longer exists
    if (!accountIdSet.has(member.googleAccountId)) {
      skippedOrphan++;
      console.log(
        `  Skipping member ${member.id}: google account ${member.googleAccountId} not found`,
      );
      continue;
    }

    await db.insert(schema.memberBlockingCalendars).values({
      projectMemberId: member.id,
      googleAccountId: member.googleAccountId,
      calendarId: "primary",
    });
    insertedBlocking++;
  }
  console.log(
    `Inserted ${insertedBlocking} member_blocking_calendars rows (${skippedOrphan} skipped due to missing accounts)`,
  );

  console.log("Migration complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
