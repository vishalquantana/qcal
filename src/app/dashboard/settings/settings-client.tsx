"use client";

import { useState, useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Loader2,
  Globe,
  User,
  Mail,
  Search,
  ChevronDown,
  Plus,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

const TIMEZONES = Intl.supportedValuesOf("timeZone");

interface Account {
  id: string;
  googleEmail: string;
  isPrimary: boolean;
  createdAt: string;
}

interface SettingsClientProps {
  user: {
    name: string;
    email: string;
    timezone: string;
    syncEnabled: boolean;
  };
  accounts: Account[];
}

export function SettingsClient({ user, accounts }: SettingsClientProps) {
  const router = useRouter();
  const [timezone, setTimezone] = useState(user.timezone);
  const [isSaving, setIsSaving] = useState(false);
  const [tzSearch, setTzSearch] = useState("");
  const [tzOpen, setTzOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [syncEnabled, setSyncEnabled] = useState(user.syncEnabled);
  const [isSavingSync, setIsSavingSync] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null);

  const filteredTimezones = useMemo(() => {
    if (!tzSearch) return TIMEZONES;
    const q = tzSearch.toLowerCase();
    return TIMEZONES.filter((tz) => tz.toLowerCase().includes(q));
  }, [tzSearch]);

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

  const handleToggleSync = useCallback(async () => {
    const newValue = !syncEnabled;
    setIsSavingSync(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncEnabled: newValue }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to update sync setting");
        return;
      }
      setSyncEnabled(newValue);
      toast.success(
        newValue ? "Cross-calendar sync enabled" : "Cross-calendar sync disabled",
      );
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setIsSavingSync(false);
    }
  }, [syncEnabled]);

  const handleLinkAccount = useCallback(async () => {
    setIsLinking(true);
    try {
      const res = await fetch("/api/accounts/link", { method: "POST" });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to generate link");
        return;
      }
      const { url } = await res.json();
      window.location.href = url;
    } catch {
      toast.error("An unexpected error occurred");
      setIsLinking(false);
    }
  }, []);

  const handleUnlink = useCallback(
    async (accountId: string) => {
      setUnlinkingId(accountId);
      try {
        const res = await fetch(`/api/accounts/${accountId}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to unlink account");
          return;
        }
        toast.success("Account unlinked");
        router.refresh();
      } catch {
        toast.error("An unexpected error occurred");
      } finally {
        setUnlinkingId(null);
      }
    },
    [router],
  );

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

        {/* Connected Google Accounts */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Connected Accounts</CardTitle>
            <CardDescription>
              Google accounts linked to your qcal profile
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {accounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between rounded-md border px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Mail className="text-muted-foreground size-4" />
                  <span className="text-sm font-medium">
                    {account.googleEmail}
                  </span>
                  {account.isPrimary && (
                    <Badge variant="secondary">Primary</Badge>
                  )}
                </div>
                {!account.isPrimary && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600"
                    onClick={() => handleUnlink(account.id)}
                    disabled={unlinkingId === account.id}
                  >
                    {unlinkingId === account.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    Unlink
                  </Button>
                )}
              </div>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={handleLinkAccount}
              disabled={isLinking}
            >
              {isLinking ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Add Google Account
            </Button>
          </CardContent>
        </Card>

        {/* Cross-Calendar Sync */}
        {accounts.length >= 2 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Cross-Calendar Sync</CardTitle>
              <CardDescription>
                Automatically copy events between your connected Google calendars
                to keep them in sync
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant={syncEnabled ? "default" : "outline"}
                size="sm"
                onClick={handleToggleSync}
                disabled={isSavingSync}
              >
                {isSavingSync ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <RefreshCw className="size-4" />
                )}
                {syncEnabled ? "Sync Enabled" : "Enable Sync"}
              </Button>
            </CardContent>
          </Card>
        )}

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
              <div className="relative">
                <Button
                  id="timezone"
                  type="button"
                  variant="outline"
                  className="w-full justify-between font-normal"
                  onClick={() => {
                    setTzOpen(!tzOpen);
                    setTimeout(() => searchRef.current?.focus(), 0);
                  }}
                >
                  {timezone || "Select timezone..."}
                  <ChevronDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
                {tzOpen && (
                  <div className="absolute z-50 mt-1 w-full rounded-md border bg-white shadow-lg dark:bg-zinc-950">
                    <div className="flex items-center border-b px-3 py-2">
                      <Search className="mr-2 size-4 shrink-0 opacity-50" />
                      <input
                        ref={searchRef}
                        className="w-full bg-transparent text-sm outline-none placeholder:text-zinc-400"
                        placeholder="Search timezones..."
                        value={tzSearch}
                        onChange={(e) => setTzSearch(e.target.value)}
                      />
                    </div>
                    <div className="max-h-60 overflow-y-auto p-1">
                      {filteredTimezones.length === 0 ? (
                        <p className="px-3 py-2 text-sm text-zinc-500">
                          No timezone found.
                        </p>
                      ) : (
                        filteredTimezones.map((tz) => (
                          <button
                            key={tz}
                            type="button"
                            className={`w-full rounded-sm px-3 py-1.5 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                              tz === timezone
                                ? "bg-zinc-100 font-medium dark:bg-zinc-800"
                                : ""
                            }`}
                            onClick={() => {
                              setTimezone(tz);
                              setTzOpen(false);
                              setTzSearch("");
                            }}
                          >
                            {tz.replace(/_/g, " ")}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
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
