"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import {
  Clock,
  MapPin,
  ExternalLink,
  User,
  Users,
  Check,
  X,
  HelpCircle,
  Minus,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ConferenceBadge } from "@/components/conference-icon";
import type { CalendarEvent } from "@/app/dashboard/calendar/types";

// ── HTML sanitizer ──────────────────────────────────────────────

const ALLOWED_TAGS = new Set([
  "a",
  "b",
  "strong",
  "i",
  "em",
  "br",
  "p",
  "ul",
  "ol",
  "li",
  "span",
  "div",
]);

function sanitizeHtml(html: string): string {
  // Strip script/style tags and their content
  let clean = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  // Remove event handlers
  clean = clean.replace(/\s+on\w+\s*=\s*"[^"]*"/gi, "");
  clean = clean.replace(/\s+on\w+\s*=\s*'[^']*'/gi, "");
  // Strip disallowed tags but keep content
  clean = clean.replace(/<\/?([a-z]\w*)\b[^>]*>/gi, (match, tag) => {
    const lowerTag = tag.toLowerCase();
    if (!ALLOWED_TAGS.has(lowerTag)) return "";
    // For anchor tags, ensure target=_blank and rel
    if (lowerTag === "a") {
      // Add target=_blank if not present
      let updated = match;
      if (!/target\s*=/i.test(updated)) {
        updated = updated.replace(/<a\b/i, '<a target="_blank"');
      }
      if (!/rel\s*=/i.test(updated)) {
        updated = updated.replace(
          /<a\b/i,
          '<a rel="noopener noreferrer"',
        );
      }
      return updated;
    }
    return match;
  });
  return clean;
}

// ── RSVP helpers ──────────────────────────────────────────────

const RSVP_CONFIG: Record<
  string,
  { label: string; color: string; icon: typeof Check }
> = {
  accepted: { label: "Accepted", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200", icon: Check },
  declined: { label: "Declined", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200", icon: X },
  tentative: { label: "Maybe", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200", icon: HelpCircle },
  needsAction: { label: "No response", color: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400", icon: Minus },
};

function getInitials(name?: string, email?: string): string {
  if (name) {
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  }
  return (email ?? "?")[0].toUpperCase();
}

// ── Component ──────────────────────────────────────────────────

export function EventDetailPanel({
  event,
  open,
  onOpenChange,
  onRsvpUpdate,
}: {
  event: CalendarEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRsvpUpdate?: (
    eventId: string,
    responseStatus: string,
  ) => void;
}) {
  const [rsvpLoading, setRsvpLoading] = useState<string | null>(null);

  if (!event) return null;

  const start = parseISO(event.start);
  const end = parseISO(event.end);
  const selfAttendee = event.attendees?.find((a) => a.self === true);

  async function handleRsvp(responseStatus: string) {
    if (!event) return;
    setRsvpLoading(responseStatus);
    try {
      const res = await fetch(
        `/api/calendar/events/${event.id}/rsvp`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accountId: event.accountId,
            calendarId: event.calendarId,
            responseStatus,
          }),
        },
      );
      if (res.ok) {
        onRsvpUpdate?.(event.id, responseStatus);
      }
    } catch {
      // silently fail — user can retry
    } finally {
      setRsvpLoading(null);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          {/* Header: title with color dot */}
          <div className="flex items-center gap-2">
            <div
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: event.color }}
            />
            <SheetTitle className="text-base">{event.summary}</SheetTitle>
          </div>
          <SheetDescription className="flex items-center gap-1.5">
            <Clock className="size-3.5" />
            {event.allDay ? (
              <span>{format(start, "EEEE, MMMM d, yyyy")} — All day</span>
            ) : (
              <span>
                {format(start, "EEE, MMM d, yyyy")} &middot;{" "}
                {format(start, "h:mm a")} – {format(end, "h:mm a")}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 px-4 pb-4">
          {/* Conference join button */}
          {event.conferenceData && (
            <>
              <ConferenceBadge conference={event.conferenceData} />
              <Separator />
            </>
          )}

          {/* Location */}
          {event.location && (
            <>
              <div className="flex items-start gap-2 text-sm">
                <MapPin className="mt-0.5 size-4 shrink-0 text-zinc-500" />
                <span>{event.location}</span>
              </div>
              <Separator />
            </>
          )}

          {/* Description */}
          {event.description && (
            <>
              <div
                className="prose prose-sm dark:prose-invert max-w-none text-sm [&_a]:text-blue-600 [&_a]:underline"
                dangerouslySetInnerHTML={{
                  __html: sanitizeHtml(event.description),
                }}
              />
              <Separator />
            </>
          )}

          {/* Organizer */}
          {event.organizer && (
            <>
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-zinc-500">
                  <User className="size-3.5" />
                  Organizer
                </p>
                <div className="flex items-center gap-2">
                  <Avatar size="sm">
                    <AvatarFallback>
                      {getInitials(
                        event.organizer.displayName,
                        event.organizer.email,
                      )}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {event.organizer.displayName ?? event.organizer.email}
                    </p>
                    {event.organizer.displayName && event.organizer.email && (
                      <p className="truncate text-xs text-zinc-500">
                        {event.organizer.email}
                      </p>
                    )}
                  </div>
                </div>
              </div>
              <Separator />
            </>
          )}

          {/* Attendees */}
          {event.attendees && event.attendees.length > 0 && (
            <>
              <div>
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase text-zinc-500">
                  <Users className="size-3.5" />
                  Attendees ({event.attendees.length})
                </p>
                <div className="space-y-2">
                  {event.attendees.map((attendee, i) => {
                    const status =
                      attendee.responseStatus ?? "needsAction";
                    const config =
                      RSVP_CONFIG[status] ?? RSVP_CONFIG.needsAction;
                    const StatusIcon = config.icon;
                    return (
                      <div
                        key={attendee.email ?? i}
                        className="flex items-center gap-2"
                      >
                        <Avatar size="sm">
                          <AvatarFallback>
                            {getInitials(
                              attendee.displayName,
                              attendee.email,
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm">
                            {attendee.displayName ?? attendee.email}
                            {attendee.self && (
                              <span className="ml-1 text-xs text-zinc-400">
                                (you)
                              </span>
                            )}
                            {attendee.organizer && (
                              <span className="ml-1 text-xs text-zinc-400">
                                (organizer)
                              </span>
                            )}
                          </p>
                          {attendee.displayName && attendee.email && (
                            <p className="truncate text-xs text-zinc-500">
                              {attendee.email}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant="outline"
                          className={`shrink-0 gap-1 border-transparent text-[10px] ${config.color}`}
                        >
                          <StatusIcon className="size-3" />
                          {config.label}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>
              <Separator />
            </>
          )}

          {/* RSVP buttons — only if user is an attendee */}
          {selfAttendee && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-zinc-500">
                Your response
              </p>
              <div className="flex gap-2">
                {(
                  [
                    { value: "accepted", label: "Accept", variant: "default" },
                    { value: "tentative", label: "Maybe", variant: "outline" },
                    { value: "declined", label: "Decline", variant: "outline" },
                  ] as const
                ).map(({ value, label, variant }) => (
                  <Button
                    key={value}
                    size="sm"
                    variant={
                      selfAttendee.responseStatus === value
                        ? "default"
                        : variant
                    }
                    disabled={rsvpLoading !== null}
                    onClick={() => handleRsvp(value)}
                  >
                    {rsvpLoading === value ? "..." : label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Footer: Open in Google Calendar */}
          {event.htmlLink && (
            <div className="pt-2">
              <a
                href={event.htmlLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
              >
                <ExternalLink className="size-3" />
                Open in Google Calendar
              </a>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
