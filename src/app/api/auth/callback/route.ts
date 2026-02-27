import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";

import { exchangeCodeForTokens, getGoogleUserInfo } from "@/lib/auth/google";
import { db } from "@/lib/db";
import { users, googleAccounts } from "@/lib/db/schema";
import { encrypt } from "@/lib/crypto";
import { adminAuth } from "@/lib/firebase/admin";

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
    let firebaseUid: string;

    const encryptedAccessToken = encrypt(tokens.access_token);
    const encryptedRefreshToken = encrypt(tokens.refresh_token ?? "");
    const tokenExpiresAt = tokens.expiry_date ?? Date.now() + 3600 * 1000;

    if (existingUser) {
      // Existing user — update google account tokens
      userId = existingUser.id;
      firebaseUid = existingUser.firebaseUid;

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

      // Create Firebase user (or get existing one by email)
      try {
        const fbUser = await adminAuth.getUserByEmail(googleUser.email);
        firebaseUid = fbUser.uid;
      } catch {
        const fbUser = await adminAuth.createUser({
          email: googleUser.email,
          displayName: googleUser.name,
        });
        firebaseUid = fbUser.uid;
      }

      const [newUser] = await db
        .insert(users)
        .values({
          name: googleUser.name,
          email: googleUser.email,
          firebaseUid,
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

    // 4. Create Firebase custom token for the user
    const customToken = await adminAuth.createCustomToken(firebaseUid);

    // 5. Redirect to client-side auth completion page (Option A)
    const redirectPath = isNewUser ? "/onboarding" : "/dashboard";
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const completeUrl = new URL("/auth/complete", appUrl);
    completeUrl.searchParams.set("token", customToken);
    completeUrl.searchParams.set("redirect", redirectPath);

    return NextResponse.redirect(completeUrl.toString());
  } catch (error) {
    console.error("OAuth callback error:", error);
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 },
    );
  }
}
