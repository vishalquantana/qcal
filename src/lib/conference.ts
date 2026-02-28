import type { calendar_v3 } from "googleapis";

export type ConferenceType = "meet" | "zoom" | "teams" | "other";

export interface ConferenceInfo {
  type: ConferenceType;
  joinUrl: string;
  label: string;
}

const CONFERENCE_PATTERNS: { type: ConferenceType; pattern: RegExp; label: string }[] = [
  { type: "meet", pattern: /https?:\/\/meet\.google\.com\/[a-z\-]+/i, label: "Join Google Meet" },
  { type: "zoom", pattern: /https?:\/\/[\w.-]*zoom\.us\/[jw]\/\S+/i, label: "Join Zoom" },
  { type: "teams", pattern: /https?:\/\/teams\.microsoft\.com\/l\/meetup-join\/\S+/i, label: "Join Teams" },
];

export function detectConferenceType(uri: string): ConferenceType {
  for (const { type, pattern } of CONFERENCE_PATTERNS) {
    if (pattern.test(uri)) return type;
  }
  return "other";
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ");
}

function findConferenceUrl(text: string): ConferenceInfo | null {
  for (const { type, pattern, label } of CONFERENCE_PATTERNS) {
    const match = text.match(pattern);
    if (match) return { type, joinUrl: match[0], label };
  }
  return null;
}

/**
 * Extract conference/meeting link info from a Google Calendar event.
 * Priority: conferenceData entryPoints > hangoutLink > location > description
 */
export function extractConferenceInfo(
  event: calendar_v3.Schema$Event,
): ConferenceInfo | null {
  // 1. conferenceData.entryPoints with type "video"
  const videoEntry = event.conferenceData?.entryPoints?.find(
    (ep) => ep.entryPointType === "video" && ep.uri,
  );
  if (videoEntry?.uri) {
    const type = detectConferenceType(videoEntry.uri);
    const label = CONFERENCE_PATTERNS.find((p) => p.type === type)?.label ?? "Join Meeting";
    return { type, joinUrl: videoEntry.uri, label };
  }

  // 2. hangoutLink
  if (event.hangoutLink) {
    return { type: "meet", joinUrl: event.hangoutLink, label: "Join Google Meet" };
  }

  // 3. location
  if (event.location) {
    const fromLocation = findConferenceUrl(event.location);
    if (fromLocation) return fromLocation;
  }

  // 4. description (strip HTML first)
  if (event.description) {
    const plain = stripHtml(event.description);
    const fromDesc = findConferenceUrl(plain);
    if (fromDesc) return fromDesc;
  }

  return null;
}
