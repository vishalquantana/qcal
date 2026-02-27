"use client";

import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <h2 className="text-2xl font-bold">Something went wrong</h2>
        <p className="text-muted-foreground mt-2 text-sm">
          {error.message || "An unexpected error occurred."}
        </p>
        <Button onClick={reset} className="mt-6" variant="outline">
          Try again
        </Button>
      </div>
    </div>
  );
}
