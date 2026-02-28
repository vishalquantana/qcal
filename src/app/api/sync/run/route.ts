import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { syncUserCalendars } from "@/lib/google/sync";
import { logger } from "@/lib/logger";

export async function POST(request: NextRequest) {
  // Verify cron secret
  const cronSecret = process.env.SYNC_CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: "Sync not configured" },
      { status: 503 },
    );
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Get all users with sync enabled
    const syncUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.syncEnabled, 1));

    logger.info("Starting sync run", { userCount: syncUsers.length });

    let successCount = 0;
    let errorCount = 0;

    for (const u of syncUsers) {
      try {
        await syncUserCalendars(u.id);
        successCount++;
      } catch (err) {
        errorCount++;
        logger.error("User sync failed", {
          userId: u.id,
          error: String(err),
        });
      }
    }

    logger.info("Sync run complete", { successCount, errorCount });

    return NextResponse.json({
      processed: syncUsers.length,
      success: successCount,
      errors: errorCount,
    });
  } catch (error) {
    logger.error("Sync run failed", { error: String(error) });
    return NextResponse.json(
      { error: "Sync run failed" },
      { status: 500 },
    );
  }
}
