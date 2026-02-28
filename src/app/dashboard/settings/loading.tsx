import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function SettingsLoading() {
  return (
    <div>
      <div className="mb-6">
        <div className="h-8 w-32 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-1 h-4 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
      <div className="max-w-xl space-y-6">
        <Card>
          <CardHeader>
            <div className="h-5 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="mt-1 h-4 w-40 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <div className="h-3 w-12 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-9 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
            <div className="space-y-1">
              <div className="h-3 w-12 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-9 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="h-5 w-24 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </CardHeader>
          <CardContent>
            <div className="h-9 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
