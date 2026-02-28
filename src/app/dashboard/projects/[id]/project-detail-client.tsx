"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  Copy,
  Check,
  ExternalLink,
  Users,
  Calendar,
  CalendarDays,
  Clock,
  Globe,
  ArrowLeft,
  Trash2,
  Palette,
  Plus,
  Loader2,
  Mail,
  Pencil,
  RotateCw,
  XCircle,
  Save,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import type { ProjectBranding } from "@/lib/types";

interface Project {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  durations: number[];
  timezone: string;
  availabilityWindow: number;
  bufferMinutes: number;
  createdAt: Date;
}

interface ProjectDetailClientProps {
  project: Project;
  branding: ProjectBranding | null;
  memberCount: number;
  upcomingBookingsCount: number;
  bookingUrl: string;
  isOwner: boolean;
}

export function ProjectDetailClient({
  project,
  branding,
  memberCount,
  upcomingBookingsCount,
  bookingUrl,
  isOwner,
}: ProjectDetailClientProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(project.name);
  const [isSavingName, setIsSavingName] = useState(false);

  const handleSaveName = useCallback(async () => {
    const trimmed = nameValue.trim();
    if (!trimmed || trimmed === project.name) {
      setEditingName(false);
      setNameValue(project.name);
      return;
    }
    setIsSavingName(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to rename project");
        setNameValue(project.name);
      } else {
        toast.success("Project renamed");
        router.refresh();
      }
    } catch {
      toast.error("An unexpected error occurred");
      setNameValue(project.name);
    } finally {
      setIsSavingName(false);
      setEditingName(false);
    }
  }, [nameValue, project.name, project.id, router]);

  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(bookingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for browsers that don't support clipboard API
    }
  }, [bookingUrl]);

  const handleDelete = useCallback(async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/dashboard");
      } else {
        const data = await res.json();
        toast.error(data.error || "Failed to delete project");
        setIsDeleting(false);
        setShowDeleteConfirm(false);
      }
    } catch {
      toast.error("An unexpected error occurred");
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  }, [project.id, router]);

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard">
              <ArrowLeft className="size-4" />
            </Link>
          </Button>
          <div>
            {editingName ? (
              <div className="flex items-center gap-2">
                <Input
                  value={nameValue}
                  onChange={(e) => setNameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveName();
                    if (e.key === "Escape") {
                      setEditingName(false);
                      setNameValue(project.name);
                    }
                  }}
                  className="h-9 text-lg font-bold"
                  autoFocus
                  disabled={isSavingName}
                />
                <Button size="sm" onClick={handleSaveName} disabled={isSavingName}>
                  {isSavingName ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight">
                  {project.name}
                </h1>
                {isOwner && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingName(true)}
                    aria-label="Rename project"
                    className="size-7 p-0"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                )}
              </div>
            )}
            <p className="text-muted-foreground text-sm">/{project.slug}</p>
          </div>
        </div>
        {isOwner && (
          <div className="flex items-center gap-2">
            {showDeleteConfirm ? (
              <div className="flex items-center gap-2">
                <span className="text-sm text-red-600">Are you sure?</span>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Yes, Delete"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDeleteConfirm(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="text-red-600 hover:text-red-700"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Trash2 className="size-4" />
                Delete
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="branding">Branding</TabsTrigger>
          <TabsTrigger value="form">Form</TabsTrigger>
          <TabsTrigger value="hours">Hours</TabsTrigger>
          <TabsTrigger value="calendars">Calendars</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Booking Link */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Booking Link</CardTitle>
              <CardDescription>
                Share this link with clients to let them book a meeting
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <code className="bg-muted flex-1 rounded-md px-3 py-2 text-sm">
                  {bookingUrl}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCopyLink}
                  className="shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="size-4" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" />
                      Copy
                    </>
                  )}
                </Button>
                <Button variant="outline" size="sm" asChild className="shrink-0">
                  <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" />
                    Open
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardContent className="flex items-center gap-4 pt-6">
                <div className="bg-primary/10 rounded-lg p-3">
                  <Users className="text-primary size-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{memberCount}</p>
                  <p className="text-muted-foreground text-sm">
                    {memberCount === 1 ? "Member" : "Members"}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-4 pt-6">
                <div className="bg-primary/10 rounded-lg p-3">
                  <Calendar className="text-primary size-5" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{upcomingBookingsCount}</p>
                  <p className="text-muted-foreground text-sm">
                    Upcoming Bookings
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Settings Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Project Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-3">
                  <Clock className="text-muted-foreground size-4" />
                  <div>
                    <p className="text-sm font-medium">Durations</p>
                    <div className="flex gap-1.5">
                      {project.durations.map((d) => (
                        <Badge key={d} variant="secondary">
                          {d} min
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Globe className="text-muted-foreground size-4" />
                  <div>
                    <p className="text-sm font-medium">Timezone</p>
                    <p className="text-muted-foreground text-sm">
                      {project.timezone.replace(/_/g, " ")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="text-muted-foreground size-4" />
                  <div>
                    <p className="text-sm font-medium">Availability Window</p>
                    <p className="text-muted-foreground text-sm">
                      {project.availabilityWindow} days
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="text-muted-foreground size-4" />
                  <div>
                    <p className="text-sm font-medium">Buffer Time</p>
                    <p className="text-muted-foreground text-sm">
                      {project.bufferMinutes} minutes
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Branding Tab */}
        <TabsContent value="branding">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Branding</CardTitle>
              <CardDescription>
                Customize the look and feel of your booking page
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {branding && (
                <div className="flex items-center gap-3">
                  <div
                    className="size-8 rounded-lg border shadow-sm"
                    style={{ backgroundColor: branding.primaryColor }}
                  />
                  <div>
                    <p className="text-sm font-medium">
                      Current color: {branding.primaryColor}
                    </p>
                    {branding.customText && (
                      <p className="text-muted-foreground text-xs">
                        {branding.customText}
                      </p>
                    )}
                  </div>
                </div>
              )}
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/projects/${project.id}/branding`}>
                  <Palette className="size-4" />
                  {isOwner ? "Edit Branding" : "View Branding"}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Form Tab */}
        <TabsContent value="form">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Booking Form Fields</CardTitle>
              <CardDescription>
                Configure the fields shown in your booking form
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/dashboard/projects/${project.id}/form`}>
                  {isOwner ? "Edit Form Fields" : "View Form Fields"}
                </Link>
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Working Hours Tab */}
        <TabsContent value="hours">
          <WorkingHoursSection projectId={project.id} />
        </TabsContent>

        {/* Calendars Tab */}
        <TabsContent value="calendars">
          <CalendarConfigSection projectId={project.id} />
        </TabsContent>

        {/* Members Tab */}
        <TabsContent value="members">
          <MembersSection projectId={project.id} isOwner={isOwner} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MembersSection({
  projectId,
  isOwner,
}: {
  projectId: string;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [members, setMembers] = useState<
    { id: string; role: string; userName: string; userEmail: string }[]
  >([]);
  const [pendingInvites, setPendingInvites] = useState<
    { id: string; email: string; status: string }[]
  >([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actioningInviteId, setActioningInviteId] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/invites`)
      .then((res) => res.json())
      .then((data) => {
        setMembers(data.members ?? []);
        setPendingInvites(data.invites ?? []);
      })
      .catch(() => toast.error("Failed to load members"))
      .finally(() => setLoading(false));
  }, [projectId]);

  const handleInvite = useCallback(async () => {
    if (!inviteEmail.trim()) return;
    setIsInviting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail.trim() }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to send invite");
        return;
      }
      toast.success(`Invite sent to ${inviteEmail}`);
      setInviteEmail("");
      router.refresh();
      // Refresh member list
      const refreshRes = await fetch(`/api/projects/${projectId}/invites`);
      const refreshData = await refreshRes.json();
      setMembers(refreshData.members ?? []);
      setPendingInvites(refreshData.invites ?? []);
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setIsInviting(false);
    }
  }, [inviteEmail, projectId, router]);

  const handleRevokeInvite = useCallback(async (inviteId: string) => {
    setActioningInviteId(inviteId);
    try {
      const res = await fetch(`/api/projects/${projectId}/invites`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteId }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to revoke invite");
        return;
      }
      toast.success("Invite revoked");
      setPendingInvites((prev) => prev.filter((i) => i.id !== inviteId));
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setActioningInviteId(null);
    }
  }, [projectId]);

  const handleResendInvite = useCallback(async (inviteId: string) => {
    setActioningInviteId(inviteId);
    try {
      const res = await fetch(`/api/projects/${projectId}/invites`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteId }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to resend invite");
        return;
      }
      toast.success("Invite email resent");
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setActioningInviteId(null);
    }
  }, [projectId]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="size-5 animate-spin text-zinc-400" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team Members</CardTitle>
          <CardDescription>
            {members.length} {members.length === 1 ? "member" : "members"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between rounded-md border px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <Users className="text-muted-foreground size-4" />
                <div>
                  <p className="text-sm font-medium">{m.userName}</p>
                  <p className="text-xs text-zinc-500">{m.userEmail}</p>
                </div>
              </div>
              <Badge variant={m.role === "owner" ? "default" : "secondary"}>
                {m.role}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {pendingInvites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pending Invites</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between rounded-md border px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <Mail className="text-muted-foreground size-4" />
                  <span className="text-sm">{inv.email}</span>
                  <Badge variant="outline">Pending</Badge>
                </div>
                {isOwner && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleResendInvite(inv.id)}
                      disabled={actioningInviteId === inv.id}
                      aria-label="Resend invite"
                    >
                      {actioningInviteId === inv.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <RotateCw className="size-4" />
                      )}
                      Resend
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-600"
                      onClick={() => handleRevokeInvite(inv.id)}
                      disabled={actioningInviteId === inv.id}
                      aria-label="Revoke invite"
                    >
                      <XCircle className="size-4" />
                      Revoke
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {isOwner && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite a team member</CardTitle>
            <CardDescription>
              They will need a qcal account with the same email to accept
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="colleague@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleInvite()}
                className="flex-1"
              />
              <Button
                size="sm"
                onClick={handleInvite}
                disabled={isInviting || !inviteEmail.trim()}
              >
                {isInviting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                Invite
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const DEFAULT_HOURS = [1, 2, 3, 4, 5].map((d) => ({
  dayOfWeek: d,
  startTime: "09:00",
  endTime: "17:00",
}));

interface HourEntry {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

function WorkingHoursSection({ projectId }: { projectId: string }) {
  const [hours, setHours] = useState<HourEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/working-hours`)
      .then((res) => res.json())
      .then((data) => {
        const h = data.hours ?? [];
        setHours(h.length > 0 ? h : DEFAULT_HOURS);
        setInitialized(h.length > 0);
      })
      .catch(() => toast.error("Failed to load working hours"))
      .finally(() => setLoading(false));
  }, [projectId]);

  const toggleDay = useCallback(
    (day: number) => {
      const exists = hours.find((h) => h.dayOfWeek === day);
      if (exists) {
        setHours(hours.filter((h) => h.dayOfWeek !== day));
      } else {
        setHours(
          [...hours, { dayOfWeek: day, startTime: "09:00", endTime: "17:00" }].sort(
            (a, b) => a.dayOfWeek - b.dayOfWeek,
          ),
        );
      }
    },
    [hours],
  );

  const updateTime = useCallback(
    (day: number, field: "startTime" | "endTime", value: string) => {
      setHours(
        hours.map((h) => (h.dayOfWeek === day ? { ...h, [field]: value } : h)),
      );
    },
    [hours],
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/working-hours`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error || "Failed to save");
        return;
      }
      toast.success("Working hours saved");
      setInitialized(true);
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  }, [hours, projectId]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="size-5 animate-spin text-zinc-400" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Working Hours</CardTitle>
        <CardDescription>
          Set your available hours for this project.{" "}
          {!initialized && "Defaults: Mon-Fri 9 AM — 5 PM."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {DAYS.map((name, i) => {
          const entry = hours.find((h) => h.dayOfWeek === i);
          return (
            <div key={i} className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleDay(i)}
                className={`w-24 rounded-md border px-3 py-1.5 text-left text-sm font-medium transition-colors ${
                  entry
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 text-zinc-400 dark:border-zinc-800"
                }`}
              >
                {name.slice(0, 3)}
              </button>
              {entry ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="time"
                    value={entry.startTime}
                    onChange={(e) => updateTime(i, "startTime", e.target.value)}
                    className="w-28"
                  />
                  <span className="text-muted-foreground text-sm">to</span>
                  <Input
                    type="time"
                    value={entry.endTime}
                    onChange={(e) => updateTime(i, "endTime", e.target.value)}
                    className="w-28"
                  />
                </div>
              ) : (
                <span className="text-muted-foreground text-sm">Unavailable</span>
              )}
            </div>
          );
        })}
        <Button
          onClick={handleSave}
          disabled={saving}
          size="sm"
          className="mt-4"
        >
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Hours"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

// ── Calendar Config Section ─────────────────────────────────────────

interface CalendarConfigData {
  insertionAccountId: string;
  blockingCalendars: { googleAccountId: string; calendarId: string }[];
  accounts: {
    accountId: string;
    accountEmail: string;
    calendars: { id: string; summary: string; primary: boolean }[];
  }[];
}

function CalendarConfigSection({ projectId }: { projectId: string }) {
  const [data, setData] = useState<CalendarConfigData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [insertionAccountId, setInsertionAccountId] = useState("");
  const [blockingCalendars, setBlockingCalendars] = useState<
    { googleAccountId: string; calendarId: string }[]
  >([]);

  useEffect(() => {
    fetch(`/api/projects/${projectId}/calendar-config`)
      .then((res) => res.json())
      .then((d: CalendarConfigData) => {
        setData(d);
        setInsertionAccountId(d.insertionAccountId);
        setBlockingCalendars(d.blockingCalendars);
      })
      .catch(() => toast.error("Failed to load calendar config"))
      .finally(() => setLoading(false));
  }, [projectId]);

  const toggleBlocking = useCallback(
    (googleAccountId: string, calendarId: string) => {
      setBlockingCalendars((prev) => {
        const exists = prev.find(
          (b) =>
            b.googleAccountId === googleAccountId &&
            b.calendarId === calendarId,
        );
        if (exists) {
          return prev.filter(
            (b) =>
              !(
                b.googleAccountId === googleAccountId &&
                b.calendarId === calendarId
              ),
          );
        }
        return [...prev, { googleAccountId, calendarId }];
      });
    },
    [],
  );

  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/calendar-config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ insertionAccountId, blockingCalendars }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.error || "Failed to save");
        return;
      }
      toast.success("Calendar config saved");
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setSaving(false);
    }
  }, [projectId, insertionAccountId, blockingCalendars]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="size-5 animate-spin text-zinc-400" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.accounts.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-zinc-500">
          No Google accounts linked. Go to Settings to add one.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Event Insertion Calendar */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Event Insertion Calendar</CardTitle>
          <CardDescription>
            Which account receives booking events when someone books a meeting
          </CardDescription>
        </CardHeader>
        <CardContent>
          <select
            className="w-full rounded-md border bg-white px-3 py-2 text-sm dark:bg-zinc-950"
            value={insertionAccountId}
            onChange={(e) => setInsertionAccountId(e.target.value)}
          >
            {data.accounts.map((acct) => (
              <option key={acct.accountId} value={acct.accountId}>
                {acct.accountEmail}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Blocking Calendars */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Blocking Calendars</CardTitle>
          <CardDescription>
            Events on these calendars block your availability for this project
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.accounts.map((acct) => (
            <div key={acct.accountId}>
              <p className="mb-2 text-xs font-semibold text-zinc-500">
                {acct.accountEmail}
              </p>
              <div className="space-y-1.5">
                {acct.calendars.map((cal) => {
                  const isChecked = blockingCalendars.some(
                    (b) =>
                      b.googleAccountId === acct.accountId &&
                      b.calendarId === cal.id,
                  );
                  return (
                    <label
                      key={cal.id}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() =>
                          toggleBlocking(acct.accountId, cal.id)
                        }
                        className="accent-blue-600"
                      />
                      {cal.summary}
                      {cal.primary && (
                        <Badge variant="secondary" className="text-[10px]">
                          Primary
                        </Badge>
                      )}
                    </label>
                  );
                })}
                {acct.calendars.length === 0 && (
                  <p className="text-xs text-zinc-400">
                    No calendars available
                  </p>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving} size="sm">
        {saving ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Saving...
          </>
        ) : (
          <>
            <Save className="size-4" />
            Save Calendar Config
          </>
        )}
      </Button>
    </div>
  );
}
