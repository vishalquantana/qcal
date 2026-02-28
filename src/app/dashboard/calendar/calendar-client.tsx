"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  addDays,
  addWeeks,
  subDays,
  subWeeks,
  format,
  isSameDay,
  parseISO,
  differenceInMinutes,
} from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  PanelLeftClose,
  PanelLeft,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  TooltipProvider,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { ConferenceBadge } from "@/components/conference-icon";
import { EventDetailPanel } from "@/components/dashboard/event-detail-panel";
import type {
  CalendarEvent,
  CalendarAccount,
  ViewMode,
} from "@/app/dashboard/calendar/types";

// ── Constants ──────────────────────────────────────────────────────

const HOUR_HEIGHT = 60; // px per hour
const HOURS = Array.from({ length: 24 }, (_, i) => i);

// ── Component ──────────────────────────────────────────────────────

export function CalendarClient() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [accounts, setAccounts] = useState<CalendarAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [hiddenAccounts, setHiddenAccounts] = useState<Set<string>>(
    new Set(),
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(
    null,
  );
  const [panelOpen, setPanelOpen] = useState(false);

  // Calculate the time range for the current view
  const { timeMin, timeMax, days } = useMemo(() => {
    if (viewMode === "day") {
      const start = startOfDay(currentDate);
      const end = endOfDay(currentDate);
      return { timeMin: start, timeMax: end, days: [start] };
    }
    const start = startOfWeek(currentDate, { weekStartsOn: 0 });
    const end = endOfWeek(currentDate, { weekStartsOn: 0 });
    const d: Date[] = [];
    for (let i = 0; i < 7; i++) d.push(addDays(start, i));
    return { timeMin: start, timeMax: end, days: d };
  }, [currentDate, viewMode]);

  // Fetch calendars list (once)
  useEffect(() => {
    fetch("/api/calendar/calendars")
      .then((res) => res.json())
      .then((data) => setAccounts(data.accounts ?? []))
      .catch(() => {});
  }, []);

  const [fetchErrors, setFetchErrors] = useState<string[]>([]);

  // Fetch events for the current time range
  useEffect(() => {
    setLoading(true);
    setFetchErrors([]);
    const params = new URLSearchParams({
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
    });
    fetch(`/api/calendar/events?${params}`)
      .then((res) => res.json())
      .then((data) => {
        setEvents(data.events ?? []);
        if (data.errors?.length) {
          setFetchErrors(data.errors);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [timeMin, timeMax]);

  // Navigation
  const goToday = useCallback(() => setCurrentDate(new Date()), []);
  const goPrev = useCallback(
    () =>
      setCurrentDate((d) =>
        viewMode === "day" ? subDays(d, 1) : subWeeks(d, 1),
      ),
    [viewMode],
  );
  const goNext = useCallback(
    () =>
      setCurrentDate((d) =>
        viewMode === "day" ? addDays(d, 1) : addWeeks(d, 1),
      ),
    [viewMode],
  );

  // Filter events by hidden accounts
  const visibleEvents = useMemo(
    () => events.filter((e) => !hiddenAccounts.has(e.accountId)),
    [events, hiddenAccounts],
  );

  const toggleAccount = useCallback((accountId: string) => {
    setHiddenAccounts((prev) => {
      const next = new Set(prev);
      if (next.has(accountId)) next.delete(accountId);
      else next.add(accountId);
      return next;
    });
  }, []);

  // Date label
  const dateLabel = useMemo(() => {
    if (viewMode === "day") return format(currentDate, "EEEE, MMMM d, yyyy");
    const start = startOfWeek(currentDate, { weekStartsOn: 0 });
    const end = endOfWeek(currentDate, { weekStartsOn: 0 });
    if (start.getMonth() === end.getMonth()) {
      return `${format(start, "MMMM d")} – ${format(end, "d, yyyy")}`;
    }
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }, [currentDate, viewMode]);

  // Open event detail panel
  const openEventPanel = useCallback((ev: CalendarEvent) => {
    setSelectedEvent(ev);
    setPanelOpen(true);
  }, []);

  // RSVP optimistic update
  const handleRsvpUpdate = useCallback(
    (eventId: string, responseStatus: string) => {
      setEvents((prev) =>
        prev.map((ev) => {
          if (ev.id !== eventId) return ev;
          return {
            ...ev,
            attendees: ev.attendees?.map((a) =>
              a.self ? { ...a, responseStatus } : a,
            ),
          };
        }),
      );
      // Also update selectedEvent if it's the same
      setSelectedEvent((prev) => {
        if (!prev || prev.id !== eventId) return prev;
        return {
          ...prev,
          attendees: prev.attendees?.map((a) =>
            a.self ? { ...a, responseStatus } : a,
          ),
        };
      });
    },
    [],
  );

  return (
    <TooltipProvider>
      <div className="flex h-[calc(100vh-3.5rem)] flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between border-b px-4 py-2">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="size-4" />
              ) : (
                <PanelLeft className="size-4" />
              )}
            </Button>
            <Button variant="outline" size="sm" onClick={goPrev}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={goToday}>
              Today
            </Button>
            <Button variant="outline" size="sm" onClick={goNext}>
              <ChevronRight className="size-4" />
            </Button>
            <span className="ml-2 text-sm font-medium">{dateLabel}</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant={viewMode === "day" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("day")}
            >
              Day
            </Button>
            <Button
              variant={viewMode === "week" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("week")}
            >
              Week
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          {sidebarOpen && (
            <div className="w-56 shrink-0 overflow-y-auto border-r p-3">
              <p className="mb-2 text-xs font-semibold uppercase text-zinc-500">
                Calendars
              </p>
              {accounts.map((acct) => (
                <div key={acct.accountId} className="mb-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={!hiddenAccounts.has(acct.accountId)}
                      onChange={() => toggleAccount(acct.accountId)}
                      className="accent-blue-600"
                    />
                    <span className="truncate">{acct.accountEmail}</span>
                  </label>
                </div>
              ))}
              {accounts.length === 0 && (
                <p className="text-xs text-zinc-400">No accounts linked</p>
              )}
            </div>
          )}

          {/* Calendar Grid */}
          <div className="relative flex-1 overflow-auto">
            {fetchErrors.length > 0 && (
              <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                {fetchErrors.map((e, i) => (
                  <p key={i}>{e}</p>
                ))}
              </div>
            )}
            {loading && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 dark:bg-zinc-950/60">
                <Loader2 className="size-6 animate-spin text-zinc-400" />
              </div>
            )}

            {/* Day headers */}
            <div
              className="sticky top-0 z-[5] grid border-b bg-white dark:bg-zinc-950"
              style={{
                gridTemplateColumns: `4rem repeat(${days.length}, 1fr)`,
              }}
            >
              <div className="border-r" />
              {days.map((day) => (
                <div
                  key={day.toISOString()}
                  className={`border-r px-2 py-2 text-center text-xs font-medium ${
                    isSameDay(day, new Date())
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                      : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  <div>{format(day, "EEE")}</div>
                  <div className="text-lg font-bold">{format(day, "d")}</div>
                </div>
              ))}
            </div>

            {/* Hour grid */}
            <div
              className="relative grid"
              style={{
                gridTemplateColumns: `4rem repeat(${days.length}, 1fr)`,
              }}
            >
              {/* Time labels */}
              <div className="border-r">
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="relative border-b text-right text-[10px] text-zinc-400"
                    style={{ height: HOUR_HEIGHT }}
                  >
                    <span className="absolute -top-2 right-1">
                      {h === 0
                        ? ""
                        : h <= 12
                          ? `${h} AM`
                          : `${h - 12} PM`}
                    </span>
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {days.map((day) => {
                const dayEvents = visibleEvents.filter((e) => {
                  if (e.allDay) return false;
                  const evStart = parseISO(e.start);
                  return isSameDay(evStart, day);
                });

                return (
                  <div
                    key={day.toISOString()}
                    className="relative border-r"
                  >
                    {/* Hour lines */}
                    {HOURS.map((h) => (
                      <div
                        key={h}
                        className="border-b border-zinc-100 dark:border-zinc-800"
                        style={{ height: HOUR_HEIGHT }}
                      />
                    ))}

                    {/* Events */}
                    {dayEvents.map((ev) => {
                      const evStart = parseISO(ev.start);
                      const evEnd = parseISO(ev.end);
                      const dayStart = startOfDay(day);
                      const topMin = differenceInMinutes(evStart, dayStart);
                      const durationMin = differenceInMinutes(evEnd, evStart);
                      const top = (topMin / 60) * HOUR_HEIGHT;
                      const height = Math.max(
                        (durationMin / 60) * HOUR_HEIGHT,
                        20,
                      );

                      return (
                        <Tooltip key={ev.id}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              className="absolute left-1 right-1 overflow-hidden rounded px-1.5 py-0.5 text-left text-xs text-white shadow-sm transition-opacity hover:opacity-90"
                              style={{
                                top,
                                height,
                                backgroundColor: ev.color,
                              }}
                              onClick={() => openEventPanel(ev)}
                            >
                              <div className="truncate font-medium">
                                {ev.conferenceData && (
                                  <Video className="mr-1 inline size-3 align-text-bottom" />
                                )}
                                {ev.summary}
                              </div>
                              {durationMin >= 30 && (
                                <div className="truncate text-[10px] opacity-80">
                                  {format(evStart, "h:mm a")} –{" "}
                                  {format(evEnd, "h:mm a")}
                                </div>
                              )}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="right" className="max-w-xs">
                            <p className="font-medium">{ev.summary}</p>
                            <p className="text-xs opacity-80">
                              {format(evStart, "h:mm a")} –{" "}
                              {format(evEnd, "h:mm a")}
                            </p>
                            {ev.conferenceData && (
                              <div className="mt-1.5">
                                <ConferenceBadge
                                  conference={ev.conferenceData}
                                  className="text-[10px]"
                                />
                              </div>
                            )}
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Event Detail Panel */}
        <EventDetailPanel
          event={selectedEvent}
          open={panelOpen}
          onOpenChange={(open) => {
            setPanelOpen(open);
            if (!open) setSelectedEvent(null);
          }}
          onRsvpUpdate={handleRsvpUpdate}
        />
      </div>
    </TooltipProvider>
  );
}
