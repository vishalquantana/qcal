"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface InviteClientProps {
  token: string;
  projectName: string;
  inviterName: string;
  inviteEmail: string;
  userEmail: string;
  emailMatch: boolean;
}

export function InviteClient({
  token,
  projectName,
  inviterName,
  inviteEmail,
  userEmail,
  emailMatch,
}: InviteClientProps) {
  const router = useRouter();
  const [isAccepting, setIsAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    setIsAccepting(true);
    setError(null);

    try {
      const res = await fetch(`/api/invites/${token}`, { method: "POST" });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to accept invite");
        setIsAccepting(false);
        return;
      }

      router.push(`/dashboard/projects/${data.projectSlug || data.projectId}`);
    } catch {
      setError("An unexpected error occurred");
      setIsAccepting(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
          <Users className="size-6 text-zinc-600 dark:text-zinc-300" />
        </div>
        <CardTitle className="text-xl">You&apos;re Invited</CardTitle>
        <CardDescription>
          <strong>{inviterName}</strong> invited you to join{" "}
          <strong>{projectName}</strong>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!emailMatch && (
          <div className="flex items-start gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800 dark:bg-amber-950">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div className="text-sm">
              <p className="font-medium text-amber-800 dark:text-amber-200">
                Email mismatch
              </p>
              <p className="text-amber-700 dark:text-amber-300">
                This invite was sent to <strong>{inviteEmail}</strong>, but
                you&apos;re signed in as <strong>{userEmail}</strong>. Sign in
                with the correct account to accept.
              </p>
            </div>
          </div>
        )}
        {emailMatch && (
          <p className="text-muted-foreground text-center text-sm">
            Accept this invite to collaborate on scheduling and manage bookings
            together.
          </p>
        )}
        {error && (
          <p className="text-center text-sm text-red-600">{error}</p>
        )}
      </CardContent>
      <CardFooter className="flex flex-col gap-2">
        {emailMatch ? (
          <Button
            className="w-full"
            size="lg"
            onClick={handleAccept}
            disabled={isAccepting}
          >
            {isAccepting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Joining...
              </>
            ) : (
              "Accept Invite"
            )}
          </Button>
        ) : (
          <Button
            className="w-full"
            variant="outline"
            onClick={() => router.push("/login")}
          >
            Sign in with a different account
          </Button>
        )}
        <Button
          className="w-full"
          variant="ghost"
          onClick={() => router.push("/dashboard")}
        >
          Go to Dashboard
        </Button>
      </CardFooter>
    </Card>
  );
}
