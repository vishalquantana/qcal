"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2, Globe, User, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

interface SettingsClientProps {
  user: {
    name: string;
    email: string;
    timezone: string;
  };
}

export function SettingsClient({ user }: SettingsClientProps) {
  const router = useRouter();
  const [timezone, setTimezone] = useState(user.timezone);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = useCallback(async () => {
    if (!timezone.trim()) {
      toast.error("Timezone is required");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone }),
      });

      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to save settings");
        return;
      }

      toast.success("Settings saved");
      router.refresh();
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setIsSaving(false);
    }
  }, [timezone, router]);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-sm">
          Manage your account settings
        </p>
      </div>

      <div className="space-y-6 max-w-xl">
        {/* Account Info (read-only) */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account</CardTitle>
            <CardDescription>Your account information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-2 text-xs text-zinc-500">
                <User className="size-3" />
                Name
              </Label>
              <Input value={user.name} disabled />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2 text-xs text-zinc-500">
                <Mail className="size-3" />
                Email
              </Label>
              <Input value={user.email} disabled />
            </div>
          </CardContent>
        </Card>

        {/* Timezone */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Timezone</CardTitle>
            <CardDescription>
              Used as the default for new projects
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label
                htmlFor="timezone"
                className="flex items-center gap-2 text-xs text-zinc-500"
              >
                <Globe className="size-3" />
                Timezone
              </Label>
              <Input
                id="timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="e.g. America/New_York"
              />
              <p className="text-xs text-zinc-400">
                Enter an IANA timezone (e.g. America/New_York, Europe/London,
                Asia/Kolkata)
              </p>
            </div>
            <Button onClick={handleSave} disabled={isSaving} size="sm">
              {isSaving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  Save
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
