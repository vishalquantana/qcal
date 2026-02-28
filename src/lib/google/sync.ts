import { eq, and } from "drizzle-orm";
import { google, calendar_v3 } from "googleapis";
import { db } from "@/lib/db";
import {
  users,
  googleAccounts,
  syncedEvents,
  syncCursors,
} from "@/lib/db/schema";
import {
  getCalendarClient,
  createSyncCopyEvent,
  updateSyncCopyEvent,
  deleteSyncCopyEvent,
} from "./calendar";
import { logger } from "@/lib/logger";

/**
 * Sync all calendars for a given user.
 * Copies events between all linked Google accounts.
 */
export async function syncUserCalendars(userId: string): Promise<void> {
  // Get user
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user || !user.syncEnabled) return;

  // Get all accounts
  const accounts = await db
    .select()
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, userId));

  if (accounts.length < 2) return;

  // Process each account: get changed events
  for (const account of accounts) {
    try {
      await syncAccount(userId, account, accounts);
    } catch (err) {
      logger.error("Sync failed for account", {
        accountId: account.id,
        email: account.googleEmail,
        error: String(err),
      });
    }
  }
}

async function syncAccount(
  userId: string,
  account: typeof googleAccounts.$inferSelect,
  allAccounts: (typeof googleAccounts.$inferSelect)[],
): Promise<void> {
  const client = await getCalendarClient(account.id);

  // Get sync cursor
  const [cursor] = await db
    .select()
    .from(syncCursors)
    .where(eq(syncCursors.googleAccountId, account.id))
    .limit(1);

  let events: calendar_v3.Schema$Event[] = [];
  let nextSyncToken: string | undefined;

  if (cursor?.syncToken) {
    // Incremental sync
    try {
      const result = await incrementalSync(client, cursor.syncToken);
      events = result.events;
      nextSyncToken = result.syncToken;
    } catch (err: unknown) {
      const status = (err as { code?: number }).code;
      if (status === 410) {
        // Sync token expired, do full sync
        const result = await fullSync(client);
        events = result.events;
        nextSyncToken = result.syncToken;
      } else {
        throw err;
      }
    }
  } else {
    // First-time full sync
    const result = await fullSync(client);
    events = result.events;
    nextSyncToken = result.syncToken;
  }

  // Save new sync token
  if (nextSyncToken) {
    if (cursor) {
      await db
        .update(syncCursors)
        .set({ syncToken: nextSyncToken, lastSyncAt: new Date() })
        .where(eq(syncCursors.id, cursor.id));
    } else {
      await db.insert(syncCursors).values({
        googleAccountId: account.id,
        syncToken: nextSyncToken,
      });
    }
  }

  // Process each changed event
  const otherAccounts = allAccounts.filter((a) => a.id !== account.id);

  for (const event of events) {
    if (!event.id) continue;

    // Skip events that are copies (prevent reverse-sync loops)
    const syncSource =
      event.extendedProperties?.private?.qcalSyncSource;
    if (syncSource) continue;

    const isCancelled = event.status === "cancelled";

    if (isCancelled) {
      // Delete copies on all other accounts
      const copies = await db
        .select()
        .from(syncedEvents)
        .where(
          and(
            eq(syncedEvents.userId, userId),
            eq(syncedEvents.sourceGoogleAccountId, account.id),
            eq(syncedEvents.sourceEventId, event.id),
          ),
        );

      for (const copy of copies) {
        try {
          const targetClient = await getCalendarClient(
            copy.targetGoogleAccountId,
          );
          await deleteSyncCopyEvent(
            targetClient,
            copy.targetCalendarId,
            copy.targetEventId,
          );
        } catch (err) {
          logger.error("Failed to delete sync copy", {
            targetEventId: copy.targetEventId,
            error: String(err),
          });
        }
        await db
          .delete(syncedEvents)
          .where(eq(syncedEvents.id, copy.id));
      }
    } else {
      // Create or update copies on all other accounts
      for (const targetAccount of otherAccounts) {
        const [existingCopy] = await db
          .select()
          .from(syncedEvents)
          .where(
            and(
              eq(syncedEvents.userId, userId),
              eq(syncedEvents.sourceGoogleAccountId, account.id),
              eq(syncedEvents.sourceEventId, event.id),
              eq(syncedEvents.targetGoogleAccountId, targetAccount.id),
            ),
          )
          .limit(1);

        try {
          const targetClient = await getCalendarClient(targetAccount.id);

          if (existingCopy) {
            // Update
            await updateSyncCopyEvent(
              targetClient,
              existingCopy.targetCalendarId,
              existingCopy.targetEventId,
              event,
            );
            await db
              .update(syncedEvents)
              .set({ sourceUpdated: event.updated ?? null })
              .where(eq(syncedEvents.id, existingCopy.id));
          } else {
            // Create
            const copyEventId = await createSyncCopyEvent(
              targetClient,
              "primary",
              event,
              account.id,
            );

            if (copyEventId) {
              await db.insert(syncedEvents).values({
                userId,
                sourceGoogleAccountId: account.id,
                sourceCalendarId: "primary",
                sourceEventId: event.id,
                targetGoogleAccountId: targetAccount.id,
                targetCalendarId: "primary",
                targetEventId: copyEventId,
                sourceUpdated: event.updated ?? null,
              });
            }
          }
        } catch (err) {
          logger.error("Failed to sync event to target account", {
            sourceEventId: event.id,
            targetAccountId: targetAccount.id,
            error: String(err),
          });
        }
      }
    }
  }
}

async function incrementalSync(
  client: calendar_v3.Calendar,
  syncToken: string,
): Promise<{ events: calendar_v3.Schema$Event[]; syncToken?: string }> {
  const events: calendar_v3.Schema$Event[] = [];
  let pageToken: string | undefined;
  let nextSyncToken: string | undefined;

  do {
    const res = await client.events.list({
      calendarId: "primary",
      syncToken,
      pageToken,
      showDeleted: true,
    });

    if (res.data.items) {
      events.push(...res.data.items);
    }
    pageToken = res.data.nextPageToken ?? undefined;
    nextSyncToken = res.data.nextSyncToken ?? undefined;
  } while (pageToken);

  return { events, syncToken: nextSyncToken };
}

async function fullSync(
  client: calendar_v3.Calendar,
): Promise<{ events: calendar_v3.Schema$Event[]; syncToken?: string }> {
  const events: calendar_v3.Schema$Event[] = [];
  let pageToken: string | undefined;
  let nextSyncToken: string | undefined;

  const now = new Date();
  const timeMin = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); // -7 days
  const timeMax = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // +30 days

  do {
    const res = await client.events.list({
      calendarId: "primary",
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      pageToken,
    });

    if (res.data.items) {
      events.push(...res.data.items);
    }
    pageToken = res.data.nextPageToken ?? undefined;
    nextSyncToken = res.data.nextSyncToken ?? undefined;
  } while (pageToken);

  return { events, syncToken: nextSyncToken };
}
