import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getGoogleAuthUrl } from "@/lib/auth/google";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const state = JSON.stringify({
    action: "link_account",
    returnTo: "/dashboard/settings",
  });

  const url = getGoogleAuthUrl({ state });

  return NextResponse.json({ url });
}
