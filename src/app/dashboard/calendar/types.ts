import type { ConferenceInfo } from "@/lib/conference";

export interface CalendarEvent {
  id: string;
  summary: string;
  start: string;
  end: string;
  allDay: boolean;
  accountEmail: string;
  accountId: string;
  calendarId: string;
  color: string;
  htmlLink?: string;
  description?: string;
  location?: string;
  status?: string;
  organizer?: {
    email?: string;
    displayName?: string;
    self?: boolean;
  };
  attendees?: {
    email?: string;
    displayName?: string;
    responseStatus?: string;
    self?: boolean;
    organizer?: boolean;
  }[];
  conferenceData?: ConferenceInfo | null;
  hangoutLink?: string;
}

export interface CalendarAccount {
  accountId: string;
  accountEmail: string;
  calendars: {
    id: string;
    summary: string;
    primary: boolean;
    backgroundColor?: string;
  }[];
}

export type ViewMode = "day" | "week";
