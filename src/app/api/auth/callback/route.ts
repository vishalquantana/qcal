import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";

import { exchangeCodeForTokens, getGoogleUserInfo } from "@/lib/auth/google";
import { createSession, getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { users, googleAccounts } from "@/lib/db/schema";
import { encrypt } from "@/lib/crypto";

interface OAuthState {
  action?: "link_account";
  returnTo?: string;
}

function parseState(raw: string | null): OAuthState {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) return parsed;
  } catch {
    // Legacy: state is a plain redirect path string
    if (raw.startsWith("/")) return { returnTo: raw };
  }
  return {};
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const rawState = searchParams.get("state");
  const state = parseState(rawState);

  if (!code) {
    return NextResponse.json({ error: "Missing code parameter" }, { status: 400 });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  try {
    // 1. Exchange auth code for tokens
    const tokens = await exchangeCodeForTokens(code);

    if (!tokens.access_token) {
      return NextResponse.json({ error: "No access token received" }, { status: 400 });
    }

    // 2. Get user info from Google
    const googleUser = await getGoogleUserInfo(tokens.access_token);

    const encryptedAccessToken = encrypt(tokens.access_token);
    const encryptedRefreshToken = encrypt(tokens.refresh_token ?? "");
    const tokenExpiresAt = tokens.expiry_date ?? Date.now() + 3600 * 1000;

    // ── Link-account flow ────────────────────────────────────────────
    if (state.action === "link_account") {
      const currentUser = await getCurrentUser();
      if (!currentUser) {
        return NextResponse.redirect(
          new URL("/login", appUrl).toString(),
        );
      }

      // Check if this google email is already linked to the current user
      const [existing] = await db
        .select()
        .from(googleAccounts)
        .where(
          and(
            eq(googleAccounts.userId, currentUser.id),
            eq(googleAccounts.googleEmail, googleUser.email),
          ),
        )
        .limit(1);

      if (existing) {
        // Update tokens on existing linked account
        await db
          .update(googleAccounts)
          .set({
            accessToken: encryptedAccessToken,
            refreshToken: encryptedRefreshToken,
            tokenExpiresAt,
          })
          .where(eq(googleAccounts.id, existing.id));
      } else {
        // Check if linked to a different user
        const [otherUserAccount] = await db
          .select()
          .from(googleAccounts)
          .where(eq(googleAccounts.googleEmail, googleUser.email))
          .limit(1);

        if (otherUserAccount && otherUserAccount.userId !== currentUser.id) {
          // This Google account belongs to another qcal user
          const returnTo = state.returnTo || "/dashboard/settings";
          return NextResponse.redirect(
            new URL(
              `${returnTo}?error=account_belongs_to_another_user`,
              appUrl,
            ).toString(),
          );
        }

        // Insert new linked account (non-primary)
        await db.insert(googleAccounts).values({
          userId: currentUser.id,
          googleEmail: googleUser.email,
          accessToken: encryptedAccessToken,
          refreshToken: encryptedRefreshToken,
          tokenExpiresAt,
          isPrimary: 0,
        });
      }

      const redirectPath = state.returnTo || "/dashboard/settings";
      return NextResponse.redirect(new URL(redirectPath, appUrl).toString());
    }

    // ── Login / signup flow ──────────────────────────────────────────
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, googleUser.email))
      .limit(1);

    let userId: string;
    let isNewUser = false;

    if (existingUser) {
      userId = existingUser.id;

      // Find google account by (userId, googleEmail) for multi-account support
      const [existingAccount] = await db
        .select()
        .from(googleAccounts)
        .where(
          and(
            eq(googleAccounts.userId, userId),
            eq(googleAccounts.googleEmail, googleUser.email),
          ),
        )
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
          isPrimary: 1,
        });
      }
    } else {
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
        isPrimary: 1,
      });
    }

    // 4. Create session
    await createSession(userId);

    // 5. Redirect
    let redirectPath = "/dashboard";
    if (state.returnTo && state.returnTo.startsWith("/") && !isNewUser) {
      redirectPath = state.returnTo;
    }

    return NextResponse.redirect(new URL(redirectPath, appUrl).toString());
  } catch (error) {
    console.error("OAuth callback error:", error);
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 },
    );
  }
}
