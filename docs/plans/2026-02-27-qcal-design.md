# qcal — Group Scheduling with Branded Booking Links

## Problem

Teams need to share a single booking link where clients can find a time that works for all team members. Existing tools (Calendly) don't natively support combined multi-person availability with per-link branding.

## Solution

A web app where users sign in with Google, link their calendars, create branded booking links (individually or as a team project), and share them with clients. Clients see combined availability and book a slot that works for everyone.

## Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Next.js 14+ (App Router) |
| Styling | Tailwind CSS + shadcn/ui |
| Auth | Firebase Auth (Google OAuth) |
| Database | Turso (libSQL) + Drizzle ORM |
| Calendar | Google Calendar API |
| Email | Resend + React Email |
| File Storage | Firebase Storage |
| Deployment | Vercel |

## Data Model

### Users
- id, name, email, firebaseUid, createdAt

### GoogleAccounts
- id, userId (FK), googleEmail, accessToken (encrypted), refreshToken (encrypted), calendarId, createdAt

### Projects
- id, ownerId (FK), name, slug (unique), durations (JSON array), timezone, availabilityWindow, bufferMinutes, createdAt

### ProjectBranding
- projectId (FK, 1:1), primaryColor, logoUrl, bannerUrl, customText

### ProjectMembers
- projectId (FK), userId (FK), googleAccountId (FK), role (owner|member)

### ProjectWorkingHours
- projectMemberId, dayOfWeek, startTime, endTime

### BookingFormFields
- id, projectId (FK), label, type (text|email|phone|textarea), required, sortOrder

### Bookings
- id, projectId (FK), startTime, endTime, duration, clientName, clientEmail, formData (JSON), googleEventId, status (confirmed|cancelled), createdAt

## User Flows

### 1. Sign Up & Connect Calendars
1. User signs in with Google (Firebase Auth)
2. OAuth requests calendar.readonly + calendar.events scopes
3. User record + GoogleAccount created with tokens
4. Can add additional Google accounts from dashboard

### 2. Create a Booking Link (Project)
1. Enter name, slug, select calendars to include
2. Set allowed durations (e.g., 15, 30, 60 min)
3. Customize branding (color, logo, banner, welcome text)
4. Configure form fields (name + email required, add custom fields)
5. Get shareable link: qcal.app/book/<slug>

### 3. Invite Team Members
1. Owner enters teammate's email
2. Teammate receives invite, signs up/in with Google
3. Selects which calendar to use for this project
4. Their availability merges into the project link

### 4. Client Books a Meeting
1. Opens branded booking page
2. Selects duration
3. Sees calendar with available slots (all members must be free)
4. Picks slot, fills booking form
5. Google Calendar event created on all members' calendars
6. Confirmation + notification emails sent

### 5. Manage Bookings
1. Dashboard shows upcoming bookings per project
2. Cancel → removes calendar event, sends cancellation emails

## Availability Algorithm

1. Client selects a date range
2. Server queries Google Calendar FreeBusy API for all project members (batched)
3. Generate time slots based on configured durations + timezone
4. Filter by each member's working hours
5. Apply buffer time between slots
6. A slot is available only if ALL members are free
7. Results cached 5 min to reduce API calls

## Pages

### Public
- `/` — Landing page
- `/book/[slug]` — Branded client booking page
- `/book/[slug]/confirm` — Booking confirmation

### Auth
- `/login` — Google sign-in
- `/onboarding` — Connect calendar, set timezone

### Dashboard
- `/dashboard` — Overview (projects + upcoming bookings)
- `/dashboard/projects/new` — Create project
- `/dashboard/projects/[id]` — Project detail
- `/dashboard/projects/[id]/branding` — Customize branding
- `/dashboard/projects/[id]/form` — Configure form fields
- `/dashboard/projects/[id]/members` — Manage team
- `/dashboard/accounts` — Linked Google accounts
- `/dashboard/settings` — User settings (timezone, working hours)

## Google API Integration

### OAuth Scopes
- calendar.readonly, calendar.events, userinfo.email, userinfo.profile

### Token Management
- Tokens encrypted at rest in Turso
- Auto-refresh via Google refresh token flow
- Second account linking uses `prompt=consent` for account selection

### Security
- All Calendar API calls server-side only
- Clients never see tokens or calendar details
- Encryption key via environment variable

## Email Notifications
- Booking confirmation → client (with .ics attachment)
- New booking → all project members
- Cancellation → all parties
- Team invite → invited member

Templates built with React Email for consistent branding.
