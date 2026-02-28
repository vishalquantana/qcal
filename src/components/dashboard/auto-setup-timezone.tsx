"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export function AutoSetupTimezone() {
  const router = useRouter();

  useEffect(() => {
    async function setup() {
      let timezone = "UTC";
      try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      } catch {
        // fallback to UTC
      }

      try {
        await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ timezone }),
        });
      } catch {
        // continue to dashboard even if settings fail
      }

      router.refresh();
    }

    setup();
  }, [router]);

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="size-8 animate-spin text-zinc-400" />
        <p className="text-sm text-zinc-500">Setting up your account...</p>
      </div>
    </div>
  );
}
