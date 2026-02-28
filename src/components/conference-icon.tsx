import { Video, ExternalLink } from "lucide-react";
import type { ConferenceType, ConferenceInfo } from "@/lib/conference";

const TYPE_COLORS: Record<ConferenceType, string> = {
  meet: "text-green-600",
  zoom: "text-blue-600",
  teams: "text-purple-600",
  other: "text-zinc-500",
};

export function ConferenceIcon({
  type,
  className,
}: {
  type: ConferenceType;
  className?: string;
}) {
  return <Video className={`${TYPE_COLORS[type]} ${className ?? "size-4"}`} />;
}

export function ConferenceBadge({
  conference,
  className,
}: {
  conference: ConferenceInfo;
  className?: string;
}) {
  return (
    <a
      href={conference.joinUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-accent ${className ?? ""}`}
    >
      <ConferenceIcon type={conference.type} className="size-3.5" />
      {conference.label}
      <ExternalLink className="size-3 opacity-50" />
    </a>
  );
}
