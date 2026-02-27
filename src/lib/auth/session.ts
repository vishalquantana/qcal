import { cache } from "react";
import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

interface SessionData {
  userId?: string;
}

const SESSION_COOKIE_NAME = "__session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 5; // 5 days

function getSessionOptions() {
  return {
    password: process.env.TOKEN_ENCRYPTION_KEY!,
    cookieName: SESSION_COOKIE_NAME,
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      maxAge: SESSION_MAX_AGE,
      path: "/",
    },
  };
}

async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, getSessionOptions());
}

export async function createSession(userId: string) {
  const session = await getSession();
  session.userId = userId;
  await session.save();
}

export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session.userId) return null;
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  return user || null;
});

export async function clearSession() {
  const session = await getSession();
  session.destroy();
}
