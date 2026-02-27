"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signInWithCustomToken } from "firebase/auth";
import { auth } from "@/lib/firebase/client";

export default function AuthCompletePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get("token");
    const redirect = searchParams.get("redirect") ?? "/dashboard";

    if (!token) {
      setError("Missing authentication token.");
      return;
    }

    async function completeAuth(customToken: string, redirectPath: string) {
      try {
        // 1. Sign in to Firebase client-side with the custom token
        const userCredential = await signInWithCustomToken(auth, customToken);

        // 2. Get the ID token from the signed-in user
        const idToken = await userCredential.user.getIdToken();

        // 3. POST the ID token to our session API to set the session cookie
        const res = await fetch("/api/auth/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        });

        if (!res.ok) {
          throw new Error("Failed to create session.");
        }

        // 4. Redirect to the target page
        router.replace(redirectPath);
      } catch (err) {
        console.error("Auth completion error:", err);
        setError("Authentication failed. Please try again.");
      }
    }

    completeAuth(token, redirect);
  }, [searchParams, router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="text-red-600">{error}</p>
          <a href="/" className="mt-4 inline-block text-blue-600 underline">
            Return home
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <p className="text-lg">Completing sign-in...</p>
      </div>
    </div>
  );
}
