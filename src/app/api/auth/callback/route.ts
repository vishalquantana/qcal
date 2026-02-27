import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { exchangeCodeForTokens, getGoogleUserInfo } from "@/lib/auth/google";
import { createSession } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users, googleAccounts } from "@/lib/db/schema";
import { encrypt } from "@/lib/crypto";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.json({ error: "Missing code parameter" }, { status: 400 });
  }

  try {
    // 1. Exchange auth code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token) {
      return NextResponse.json({ error: "No access token received" }, { status: 400 });
    }

    // 2. Get user info from Google
    const googleUser = await getGoogleUserInfo(tokens.access_token);

    // 3. Check if user exists
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, googleUser.email))
      .limit(1);

    let userId: string;
    let isNewUser = false;

    const encryptedAccessToken = encrypt(tokens.access_token);
    const encryptedRefreshToken = encrypt(tokens.refresh_token ?? "");
    const tokenExpiresAt = tokens.expiry_date ?? Date.now() + 3600 * 1000;

    if (existingUser) {
      // Existing user — update google account tokens
      userId = existingUser.id;

      const [existingAccount] = await db
        .select()
        .from(googleAccounts)
        .where(eq(googleAccounts.userId, userId))
        .limit(1);

      if (existingAccount) {
        await db
          .update(googleAccounts)
          .set({
            accessToken: encryptedAccessToken,
            refreshToken: encryptedRefreshToken,
            tokenExpiresAt,
          })
          .where(eq(googleAccounts.id, existingAccount.id));
      } else {
        await db.insert(googleAccounts).values({
          userId,
          googleEmail: googleUser.email,
          accessToken: encryptedAccessToken,
          refreshToken: encryptedRefreshToken,
          tokenExpiresAt,
        });
      }
    } else {
      // New user — create user + google account records
      isNewUser = true;

      const [newUser] = await db
        .insert(users)
        .values({
          name: googleUser.name,
          email: googleUser.email,
          googleId: googleUser.id,
        })
        .returning();

      userId = newUser.id;

      await db.insert(googleAccounts).values({
        userId,
        googleEmail: googleUser.email,
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        tokenExpiresAt,
      });
    }

    // 4. Create session
    await createSession(userId);

    // 5. Redirect to dashboard or onboarding
    const redirectPath = isNewUser ? "/onboarding" : "/dashboard";
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

    return NextResponse.redirect(new URL(redirectPath, appUrl).toString());
  } catch (error) {
    console.error("OAuth callback error:", error);
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 },
    );
  }
}
