"use client";

import { useState, useCallback, useEffect } from "react";
import { Calendar, Clock, Check, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";

interface BookingClientProps {
  project: {
    name: string;
    slug: string;
    durations: number[];
    timezone: string;
    availabilityWindow: number;
  };
  branding: {
    projectId: string;
    primaryColor: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    customText: string | null;
  };
  memberCount: number;
  customFields: {
    id: string;
    label: string;
    type: string;
    required: boolean;
  }[];
}

type Step = "duration" | "datetime" | "form" | "confirmed";

interface SlotData {
  start: string;
  end: string;
}

export function BookingClient({
  project,
  branding,
  customFields,
}: BookingClientProps) {
  const [step, setStep] = useState<Step>("duration");
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [slots, setSlots] = useState<SlotData[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<SlotData | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [isBooking, setIsBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    startTime: string;
    endTime: string;
    duration: number;
  } | null>(null);

  // Generate available dates (today + availabilityWindow days)
  const availableDates: string[] = [];
  const today = new Date();
  for (let i = 0; i <= project.availabilityWindow; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    availableDates.push(d.toISOString().split("T")[0]);
  }

  // Fetch slots when date changes
  useEffect(() => {
    if (!selectedDate || !selectedDuration) return;

    let cancelled = false;
    setLoadingSlots(true);
    setSlots([]);
    setSelectedSlot(null);
    setError(null);

    fetch(
      `/api/book/${project.slug}/availability?date=${selectedDate}&duration=${selectedDuration}`,
    )
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.error) {
          setError(data.error);
        } else {
          setSlots(data.slots ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load availability");
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, selectedDuration, project.slug]);

  const handleSelectDuration = useCallback((d: number) => {
    setSelectedDuration(d);
    setStep("datetime");
  }, []);

  const handleSelectSlot = useCallback((slot: SlotData) => {
    setSelectedSlot(slot);
    setStep("form");
  }, []);

  const handleBook = useCallback(async () => {
    if (!selectedSlot || !selectedDuration) return;

    if (!clientName.trim()) {
      setError("Name is required");
      return;
    }
    if (!clientEmail.trim()) {
      setError("Email is required");
      return;
    }

    // Validate required custom fields
    for (const field of customFields) {
      if (field.required && !formData[field.id]?.trim()) {
        setError(`${field.label} is required`);
        return;
      }
    }

    setIsBooking(true);
    setError(null);

    try {
      const res = await fetch(`/api/book/${project.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: selectedSlot.start,
          duration: selectedDuration,
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          formData,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Booking failed");
        return;
      }

      const booking = await res.json();
      setConfirmedBooking({
        startTime: booking.startTime,
        endTime: booking.endTime,
        duration: booking.duration,
      });
      setStep("confirmed");
    } catch {
      setError("An unexpected error occurred");
    } finally {
      setIsBooking(false);
    }
  }, [
    selectedSlot,
    selectedDuration,
    clientName,
    clientEmail,
    formData,
    customFields,
    project.slug,
  ]);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: project.timezone,
    });
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: project.timezone,
    });
  };

  const formatDateShort = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      {/* Banner */}
      {branding.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={branding.bannerUrl}
          alt=""
          className="h-40 w-full object-cover"
        />
      ) : (
        <div
          className="h-40 w-full"
          style={{
            background: `linear-gradient(135deg, ${branding.primaryColor}22 0%, ${branding.primaryColor}44 100%)`,
          }}
        />
      )}

      <div className="mx-auto w-full max-w-xl px-4 pb-16">
        {/* Header */}
        <div className="-mt-8 mb-8 flex items-start gap-4">
          {branding.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={branding.logoUrl}
              alt={project.name}
              className="h-16 w-16 rounded-lg border-2 border-white bg-white object-contain shadow"
            />
          ) : (
            <div
              className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-white shadow"
              style={{ backgroundColor: branding.primaryColor }}
            >
              <span className="text-lg font-bold text-white">
                {project.name.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
          <div className="pt-10">
            <h1 className="text-xl font-bold">{project.name}</h1>
            {branding.customText && (
              <p className="text-muted-foreground mt-1 text-sm">
                {branding.customText}
              </p>
            )}
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Step 1: Duration picker */}
        {step === "duration" && (
          <Card>
            <CardContent className="pt-6">
              <h2 className="mb-4 text-lg font-semibold">Select a duration</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {project.durations.map((d) => (
                  <button
                    key={d}
                    onClick={() => handleSelectDuration(d)}
                    className="flex items-center justify-center gap-2 rounded-lg border-2 px-4 py-3 text-sm font-medium transition-colors hover:border-current"
                    style={{
                      borderColor:
                        selectedDuration === d
                          ? branding.primaryColor
                          : undefined,
                      color:
                        selectedDuration === d
                          ? branding.primaryColor
                          : undefined,
                    }}
                  >
                    <Clock className="size-4" />
                    {d} min
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Date + time picker */}
        {step === "datetime" && (
          <div className="space-y-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStep("duration");
                setSelectedDate("");
                setSelectedSlot(null);
              }}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>

            <Card>
              <CardContent className="pt-6">
                <h2 className="mb-1 text-lg font-semibold">Pick a date</h2>
                <p className="text-muted-foreground mb-4 text-sm">
                  {selectedDuration} minute meeting &middot;{" "}
                  {project.timezone.replace(/_/g, " ")}
                </p>

                {/* Date selector — scrollable row */}
                <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
                  {availableDates.map((d) => (
                    <button
                      key={d}
                      onClick={() => setSelectedDate(d)}
                      className="shrink-0 rounded-lg border-2 px-3 py-2 text-xs font-medium transition-colors"
                      style={{
                        borderColor:
                          selectedDate === d
                            ? branding.primaryColor
                            : undefined,
                        backgroundColor:
                          selectedDate === d
                            ? `${branding.primaryColor}10`
                            : undefined,
                        color:
                          selectedDate === d
                            ? branding.primaryColor
                            : undefined,
                      }}
                    >
                      {formatDateShort(d)}
                    </button>
                  ))}
                </div>

                {/* Time slots */}
                {selectedDate && (
                  <div>
                    <h3 className="mb-3 text-sm font-medium">
                      Available times
                    </h3>
                    {loadingSlots ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="size-5 animate-spin text-zinc-400" />
                      </div>
                    ) : slots.length === 0 ? (
                      <p className="text-muted-foreground py-8 text-center text-sm">
                        No available times on this date.
                      </p>
                    ) : (
                      <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto">
                        {slots.map((slot) => (
                          <button
                            key={slot.start}
                            onClick={() => handleSelectSlot(slot)}
                            className="rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:border-current"
                            style={{
                              borderColor:
                                selectedSlot?.start === slot.start
                                  ? branding.primaryColor
                                  : undefined,
                              color:
                                selectedSlot?.start === slot.start
                                  ? branding.primaryColor
                                  : undefined,
                            }}
                          >
                            {formatTime(slot.start)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 3: Booking form */}
        {step === "form" && selectedSlot && (
          <div className="space-y-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStep("datetime")}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>

            <Card>
              <CardContent className="pt-6">
                <div className="mb-6 rounded-lg bg-zinc-100 px-4 py-3 dark:bg-zinc-900">
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="size-4" />
                    <span className="font-medium">
                      {formatDate(selectedSlot.start)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                    <Clock className="size-4" />
                    <span>
                      {formatTime(selectedSlot.start)} –{" "}
                      {formatTime(selectedSlot.end)} &middot;{" "}
                      {selectedDuration} min
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <Label htmlFor="name">Name *</Label>
                    <Input
                      id="name"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Your name"
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </div>

                  {customFields.map((field) => (
                    <div key={field.id} className="space-y-1">
                      <Label htmlFor={field.id}>
                        {field.label}
                        {field.required && " *"}
                      </Label>
                      {field.type === "textarea" ? (
                        <Textarea
                          id={field.id}
                          value={formData[field.id] ?? ""}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          required={field.required}
                          rows={3}
                        />
                      ) : (
                        <Input
                          id={field.id}
                          type={field.type}
                          value={formData[field.id] ?? ""}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          required={field.required}
                        />
                      )}
                    </div>
                  ))}

                  <Button
                    className="w-full"
                    onClick={handleBook}
                    disabled={isBooking}
                    style={{ backgroundColor: branding.primaryColor }}
                  >
                    {isBooking ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Booking...
                      </>
                    ) : (
                      "Confirm Booking"
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 4: Confirmation */}
        {step === "confirmed" && confirmedBooking && (
          <Card>
            <CardContent className="pt-6 text-center">
              <div
                className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full"
                style={{ backgroundColor: `${branding.primaryColor}20` }}
              >
                <Check
                  className="size-6"
                  style={{ color: branding.primaryColor }}
                />
              </div>
              <h2 className="text-xl font-bold">Booking Confirmed</h2>
              <p className="text-muted-foreground mt-2 text-sm">
                You&apos;re all set! A calendar invite has been sent to your email.
              </p>
              <div className="mt-6 rounded-lg bg-zinc-100 px-4 py-3 text-left dark:bg-zinc-900">
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="size-4" />
                  <span className="font-medium">
                    {formatDate(confirmedBooking.startTime)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                  <Clock className="size-4" />
                  <span>
                    {formatTime(confirmedBooking.startTime)} –{" "}
                    {formatTime(confirmedBooking.endTime)} &middot;{" "}
                    {confirmedBooking.duration} min
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <p className="mt-8 text-center text-xs text-zinc-400">
          Powered by qcal
        </p>
      </div>
    </div>
  );
}
