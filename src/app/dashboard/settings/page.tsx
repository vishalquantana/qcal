import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";
import { SettingsClient } from "./settings-client";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const accounts = await db
    .select({
      id: googleAccounts.id,
      googleEmail: googleAccounts.googleEmail,
      isPrimary: googleAccounts.isPrimary,
      createdAt: googleAccounts.createdAt,
    })
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, user.id));

  return (
    <SettingsClient
      user={{
        name: user.name,
        email: user.email,
        timezone: user.timezone ?? "",
        syncEnabled: user.syncEnabled === 1,
      }}
      accounts={accounts.map((a) => ({
        ...a,
        isPrimary: a.isPrimary === 1,
        createdAt: a.createdAt.toISOString(),
      }))}
    />
  );
}
