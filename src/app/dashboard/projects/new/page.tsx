import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { googleAccounts } from "@/lib/db/schema";
import { CreateProjectForm } from "./create-project-form";

export default async function NewProjectPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const accounts = await db
    .select({
      id: googleAccounts.id,
      googleEmail: googleAccounts.googleEmail,
    })
    .from(googleAccounts)
    .where(eq(googleAccounts.userId, user.id));

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-bold tracking-tight">
        Create New Project
      </h1>
      <CreateProjectForm
        googleAccounts={accounts}
        defaultTimezone={user.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}
      />
    </div>
  );
}
