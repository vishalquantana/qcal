import { google } from "googleapis";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

function getOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback`,
  );
}

/**
 * Build a Google OAuth2 consent URL.
 * Uses access_type=offline and prompt=consent to always receive a refresh token.
 */
export function getGoogleAuthUrl(options?: {
  state?: string;
  loginHint?: string;
}): string {
  const client = getOAuth2Client();
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state: options?.state ?? undefined,
    login_hint: options?.loginHint ?? undefined,
  });
  return url;
}

/**
 * Exchange an authorization code for access + refresh tokens.
 */
export async function exchangeCodeForTokens(code: string) {
  const client = getOAuth2Client();
  const { tokens } = await client.getToken(code);
  return tokens;
}

/**
 * Fetch Google user profile (email, name) using the userinfo endpoint.
 */
export async function getGoogleUserInfo(accessToken: string) {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google user info: ${res.statusText}`);
  }
  const data = (await res.json()) as {
    id: string;
    email: string;
    name: string;
    picture?: string;
  };
  return data;
}
