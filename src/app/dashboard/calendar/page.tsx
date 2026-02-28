import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { CalendarClient } from "./calendar-client";

export default async function CalendarPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return <CalendarClient />;
}
