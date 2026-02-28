"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, Mail, XCircle, Loader2, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface BookingData {
  id: string;
  projectName: string;
  projectSlug: string;
  clientName: string;
  clientEmail: string;
  startTime: number;
  endTime: number;
  duration: number;
  status: string;
  createdAt: string;
}

interface BookingsClientProps {
  bookings: BookingData[];
}

export function BookingsClient({ bookings }: BookingsClientProps) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "upcoming" | "past" | "cancelled">("all");
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const now = Math.floor(Date.now() / 1000);

  const filtered = bookings.filter((b) => {
    if (filter === "upcoming") return b.status === "confirmed" && b.startTime > now;
    if (filter === "past") return b.status === "confirmed" && b.startTime <= now;
    if (filter === "cancelled") return b.status === "cancelled";
    return true;
  });

  const handleCancel = useCallback(
    async (bookingId: string) => {
      setCancellingId(bookingId);
      try {
        const res = await fetch(`/api/bookings/${bookingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "cancelled" }),
        });
        if (!res.ok) {
          const data = await res.json();
          toast.error(data.error || "Failed to cancel booking");
        } else {
          toast.success("Booking cancelled");
          router.refresh();
        }
      } catch {
        toast.error("An unexpected error occurred");
      } finally {
        setCancellingId(null);
      }
    },
    [router],
  );

  const formatDateTime = (unix: number) => {
    const d = new Date(unix * 1000);
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bookings</h1>
          <p className="text-muted-foreground text-sm">
            {bookings.length} total booking{bookings.length !== 1 && "s"}
          </p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="mb-4 flex gap-2">
        {(["all", "upcoming", "past", "cancelled"] as const).map((f) => (
          <Button
            key={f}
            variant={filter === f ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f)}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="mx-auto size-8 text-zinc-300" />
            <p className="text-muted-foreground mt-3 text-sm">
              {filter === "all"
                ? "No bookings yet. Share your booking link to get started."
                : `No ${filter} bookings.`}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((booking) => (
            <Card key={booking.id}>
              <CardContent className="flex items-center gap-4 py-4">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">
                      {booking.clientName}
                    </span>
                    <Badge
                      variant={
                        booking.status === "cancelled"
                          ? "destructive"
                          : booking.startTime > now
                            ? "default"
                            : "secondary"
                      }
                    >
                      {booking.status === "cancelled"
                        ? "Cancelled"
                        : booking.startTime > now
                          ? "Upcoming"
                          : "Past"}
                    </Badge>
                    <Badge variant="outline">{booking.projectName}</Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-zinc-500">
                    <span className="flex items-center gap-1">
                      <Mail className="size-3" />
                      {booking.clientEmail}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3" />
                      {formatDateTime(booking.startTime)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="size-3" />
                      {booking.duration} min
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {booking.status === "confirmed" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                      aria-label="Download calendar file"
                    >
                      <a
                        href={`/api/bookings/${booking.id}/ics`}
                        download
                      >
                        <Download className="size-4" />
                      </a>
                    </Button>
                  )}
                  {booking.status === "confirmed" && booking.startTime > now && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-600"
                      onClick={() => handleCancel(booking.id)}
                      disabled={cancellingId === booking.id}
                      aria-label="Cancel booking"
                    >
                      {cancellingId === booking.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <XCircle className="size-4" />
                      )}
                      Cancel
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
