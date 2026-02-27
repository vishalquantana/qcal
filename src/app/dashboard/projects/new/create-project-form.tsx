"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DURATION_OPTIONS = [15, 30, 45, 60];

const COMMON_TIMEZONES = [
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Phoenix",
  "America/Toronto",
  "America/Vancouver",
  "America/Sao_Paulo",
  "America/Argentina/Buenos_Aires",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Amsterdam",
  "Europe/Stockholm",
  "Europe/Moscow",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Australia/Melbourne",
  "Pacific/Auckland",
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

interface CreateProjectFormProps {
  googleAccounts: { id: string; googleEmail: string }[];
  defaultTimezone: string;
}

export function CreateProjectForm({
  googleAccounts,
  defaultTimezone,
}: CreateProjectFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [durations, setDurations] = useState<number[]>([30]);
  const [timezone, setTimezone] = useState(defaultTimezone);
  const [availabilityWindow, setAvailabilityWindow] = useState(14);
  const [bufferMinutes, setBufferMinutes] = useState(0);
  const [googleAccountId, setGoogleAccountId] = useState(
    googleAccounts[0]?.id || ""
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNameChange = useCallback(
    (value: string) => {
      setName(value);
      if (!slugManuallyEdited) {
        setSlug(slugify(value));
      }
    },
    [slugManuallyEdited]
  );

  const handleSlugChange = useCallback((value: string) => {
    setSlugManuallyEdited(true);
    setSlug(slugify(value));
  }, []);

  const handleDurationToggle = useCallback(
    (duration: number, checked: boolean) => {
      setDurations((prev) => {
        if (checked) {
          return [...prev, duration].sort((a, b) => a - b);
        }
        // Don't allow unchecking if it's the last one
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== duration);
      });
    },
    []
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (!slug) {
      setError("Slug is required");
      return;
    }
    if (durations.length === 0) {
      setError("At least one duration must be selected");
      return;
    }
    if (!googleAccountId) {
      setError("Please select a Google account");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug,
          durations,
          timezone,
          availabilityWindow,
          bufferMinutes,
          googleAccountId,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to create project");
        setIsSubmitting(false);
        return;
      }

      const project = await res.json();
      router.push(`/dashboard/projects/${project.id}`);
    } catch {
      setError("An unexpected error occurred");
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Project Details</CardTitle>
          <CardDescription>
            Set up your booking project. You can customize branding and form
            fields later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-600 dark:bg-red-950 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Project Name</Label>
            <Input
              id="name"
              placeholder="My Consulting"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              required
            />
          </div>

          {/* Slug */}
          <div className="space-y-2">
            <Label htmlFor="slug">URL Slug</Label>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground text-sm">/book/</span>
              <Input
                id="slug"
                placeholder="my-consulting"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                required
              />
            </div>
            <p className="text-muted-foreground text-xs">
              This will be your public booking URL
            </p>
          </div>

          {/* Durations */}
          <div className="space-y-2">
            <Label>Meeting Durations</Label>
            <div className="flex flex-wrap gap-4">
              {DURATION_OPTIONS.map((duration) => (
                <div key={duration} className="flex items-center gap-2">
                  <Checkbox
                    id={`duration-${duration}`}
                    checked={durations.includes(duration)}
                    onCheckedChange={(checked) =>
                      handleDurationToggle(duration, checked === true)
                    }
                  />
                  <Label
                    htmlFor={`duration-${duration}`}
                    className="cursor-pointer font-normal"
                  >
                    {duration} min
                  </Label>
                </div>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              Select at least one duration option
            </p>
          </div>

          {/* Timezone */}
          <div className="space-y-2">
            <Label htmlFor="timezone">Timezone</Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select timezone" />
              </SelectTrigger>
              <SelectContent>
                {COMMON_TIMEZONES.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz.replace(/_/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Availability Window */}
          <div className="space-y-2">
            <Label htmlFor="availabilityWindow">
              Availability Window (days)
            </Label>
            <Input
              id="availabilityWindow"
              type="number"
              min={1}
              max={90}
              value={availabilityWindow}
              onChange={(e) =>
                setAvailabilityWindow(parseInt(e.target.value, 10) || 14)
              }
            />
            <p className="text-muted-foreground text-xs">
              How far in advance people can book (in days)
            </p>
          </div>

          {/* Buffer Time */}
          <div className="space-y-2">
            <Label htmlFor="bufferMinutes">Buffer Time (minutes)</Label>
            <Input
              id="bufferMinutes"
              type="number"
              min={0}
              max={120}
              value={bufferMinutes}
              onChange={(e) =>
                setBufferMinutes(parseInt(e.target.value, 10) || 0)
              }
            />
            <p className="text-muted-foreground text-xs">
              Time between consecutive bookings
            </p>
          </div>

          {/* Google Account */}
          <div className="space-y-2">
            <Label htmlFor="googleAccount">Google Calendar Account</Label>
            {googleAccounts.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                No Google accounts linked. Please link a Google account first.
              </p>
            ) : (
              <Select
                value={googleAccountId}
                onValueChange={setGoogleAccountId}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select Google account" />
                </SelectTrigger>
                <SelectContent>
                  {googleAccounts.map((account) => (
                    <SelectItem key={account.id} value={account.id}>
                      {account.googleEmail}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/dashboard")}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || googleAccounts.length === 0}
          >
            {isSubmitting ? "Creating..." : "Create Project"}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
