"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Copy,
  Check,
  ExternalLink,
  Users,
  Calendar,
  Clock,
  Globe,
  ArrowLeft,
  Trash2,
  Palette,
} from "lucide-react";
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

interface ProjectBranding {
  projectId: string;
  primaryColor: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  customText: string | null;
}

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
        alert(data.error || "Failed to delete project");
        setIsDeleting(false);
        setShowDeleteConfirm(false);
      }
    } catch {
      alert("An unexpected error occurred");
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
            <h1 className="text-2xl font-bold tracking-tight">
              {project.name}
            </h1>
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

        {/* Form Tab (placeholder) */}
        <TabsContent value="form">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Booking Form Fields</CardTitle>
              <CardDescription>
                Configure the fields shown in your booking form
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Form field configuration will be available soon. You will be able
                to add custom fields like name, email, phone, and text areas.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Members Tab (placeholder) */}
        <TabsContent value="members">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Team Members</CardTitle>
              <CardDescription>
                Manage who has access to this project
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground text-sm">
                Team member management will be available soon. You will be able
                to invite members and manage their roles.
              </p>
              <div className="mt-4">
                <Badge variant="secondary">
                  {memberCount} {memberCount === 1 ? "member" : "members"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
