import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginButton } from "@/components/auth/login-button";
import { getGoogleAuthUrl } from "@/lib/auth/google";
import { getCurrentUser } from "@/lib/auth/session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnUrl?: string }>;
}) {
  // If the user is already logged in, redirect them
  const user = await getCurrentUser();
  const { returnUrl } = await searchParams;

  if (user) {
    redirect(returnUrl || "/dashboard");
  }

  const googleAuthUrl = getGoogleAuthUrl({ state: returnUrl });

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold tracking-tight">
            qcal
          </CardTitle>
          <CardDescription className="text-base">
            Group scheduling made simple
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginButton googleAuthUrl={googleAuthUrl} />
        </CardContent>
      </Card>
    </div>
  );
}
