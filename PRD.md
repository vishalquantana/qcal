# qcal — Product Requirements Document

## 1. Overview

**qcal** is a group scheduling web application that enables teams to share a single branded booking link where clients can find a time that works for all team members simultaneously. It differentiates from tools like Calendly by natively supporting multi-person combined availability with per-project branding.

**Target Users:**
- Small teams (2-10 people) who take external meetings together: sales teams, consultants, agencies, tutors, support teams
- Individual professionals who want a branded booking experience

**Core Value Proposition:** A client opens one link and sees only time slots when *all* team members are simultaneously free — no back-and-forth coordination needed.

---

## 2. Tech Stack

| Component | Technology |
|-----------|------------|
| Framework | Next.js 14+ (App Router, Server Components) |
| Styling | Tailwind CSS v4 + shadcn/ui (Radix primitives) |
| Auth | Google OAuth, session cookies |
| Database | Turso (libSQL/SQLite) + Drizzle ORM |
| Calendar | Google Calendar API (FreeBusy + Events) |
| Email | Resend + React Email |
| File Storage | AWS/Vultr Storage |
| Deployment | Vultr (live at [qcal.online](https://qcal.online)) |

---

## 3. User Flows

### Flow 1: Sign Up & Connect Calendar
1. User visits `/login` and clicks "Sign in with Google"
2. Google OAuth consent screen requests `calendar.readonly`, `calendar.events`, `userinfo.email`, `userinfo.profile` scopes
3. OAuth callback creates/updates user record and stores encrypted tokens
4. Firebase custom token bridges to client-side Firebase Auth session
5. Session cookie (`__session`) is set (httpOnly, 5-day expiry)
6. New users complete onboarding (timezone selection) at `/onboarding`
7. Users land on `/dashboard`

### Flow 2: Create a Booking Link (Project)
1. Navigate to `/dashboard/projects/new`
2. Configure: name, URL slug (auto-generated, editable), allowed durations (15/30/45/60 min), timezone, availability window (days ahead), buffer between meetings
3. Select which linked Google account/calendar to use
4. Project is created with default branding and the user as owner
5. Customize branding: primary color, logo, banner image, welcome text
6. Configure booking form: default fields (Name, Email) + custom fields (text, email, phone, textarea) with ordering
7. Shareable link generated: `{APP_URL}/book/{slug}`

### Flow 3: Invite Team Members
1. Project owner enters teammate's email address
2. System sends invite email with unique token link: `/invite/{token}`
3. Invitee clicks link, signs in with Google (if not already)
4. Invitee selects which Google calendar to use for this project
5. Invitee joins as a project member; their availability merges into the shared link

### Flow 4: Client Books a Meeting
1. Client opens branded booking page at `/book/{slug}`
2. Sees project branding (logo, banner, color, welcome text)
3. Selects desired meeting duration (if multiple offered)
4. Browses a calendar showing available dates
5. Selects a date, sees available time slots (times when ALL members are free)
6. Picks a slot, fills out the booking form (name, email, custom fields)
7. System re-verifies slot availability (double-booking prevention)
8. Google Calendar events created on all members' calendars
9. Confirmation + notification emails sent
10. Client sees confirmation page with "Add to Calendar" (.ics) option

### Flow 5: Manage Bookings
1. Dashboard shows upcoming bookings across all projects
2. Project detail shows bookings for that specific project
3. Owner/member can cancel a booking
4. Cancellation removes calendar events from all members and sends cancellation emails

---

## 4. Data Model

### Users
- `id` (UUID), `name`, `email`, `firebaseUid`, `timezone`, `createdAt`

### GoogleAccounts
- `id`, `userId` (FK), `googleEmail`, `accessToken` (AES-256-GCM encrypted), `refreshToken` (encrypted), `tokenExpiresAt`, `calendarId`, `createdAt`

### Projects
- `id`, `ownerId` (FK), `name`, `slug` (unique), `durations` (JSON array), `timezone`, `availabilityWindow` (days), `bufferMinutes`, `createdAt`

### ProjectBranding (1:1 with Project)
- `projectId` (FK/PK), `primaryColor` (hex), `logoUrl`, `bannerUrl`, `customText`

### ProjectMembers
- `id`, `projectId` (FK), `userId` (FK), `googleAccountId` (FK), `role` (owner|member), `createdAt`

### ProjectWorkingHours
- `id`, `projectMemberId` (FK), `dayOfWeek` (0-6), `startTime` ("HH:MM"), `endTime` ("HH:MM")

### BookingFormFields
- `id`, `projectId` (FK), `label`, `type` (text|email|phone|textarea), `required`, `sortOrder`

### Bookings
- `id`, `projectId` (FK), `startTime` (unix), `endTime` (unix), `duration` (min), `clientName`, `clientEmail`, `formData` (JSON), `googleEventId`, `status` (confirmed|cancelled), `createdAt`

### Invites
- `id`, `projectId` (FK), `email`, `token` (unique), `status` (pending|accepted|expired), `createdAt`

---

## 5. Pages & Routes

### Public
| Route | Description |
|-------|-------------|
| `/` | Landing page (hero, features, how-it-works, CTA) |
| `/login` | Google sign-in page |
| `/book/[slug]` | Branded client booking page |
| `/book/[slug]/confirm` | Booking confirmation |
| `/invite/[token]` | Team invite acceptance page |

### Authenticated (Dashboard)
| Route | Description |
|-------|-------------|
| `/dashboard` | Overview: projects list + upcoming bookings |
| `/dashboard/projects/new` | Create new project form |
| `/dashboard/projects/[id]` | Project detail with tabs |
| `/dashboard/projects/[id]/branding` | Branding editor |
| `/dashboard/projects/[id]/form` | Form fields editor |
| `/dashboard/projects/[id]/members` | Team members management |
| `/dashboard/accounts` | Linked Google accounts management |
| `/dashboard/settings` | User settings (timezone, working hours) |

### Internal
| Route | Description |
|-------|-------------|
| `/onboarding` | Post-signup timezone setup |
| `/auth/complete` | OAuth flow bridge (Firebase custom token exchange) |

---

## 6. Availability Algorithm

The core scheduling engine:

1. Client requests availability for a date range + duration
2. Server looks up all project members and their Google accounts
3. For each member: refresh access token if expired, query Google Calendar FreeBusy API
4. Generate candidate time slots at regular intervals (e.g., every 15 min)
5. Filter candidates by each member's working hours
6. Remove slots overlapping any member's busy periods
7. Apply buffer time between slots
8. A slot is available only if ALL members are free
9. Cache results for 5 minutes to reduce API calls
10. Return sorted array of `{start, end}` in UTC

---

## 7. API Endpoints

### Auth
- `GET /api/auth/callback` — Google OAuth redirect handler
- `POST /api/auth/session` — Create session cookie from Firebase ID token
- `DELETE /api/auth/session` — Clear session (logout)

### Projects
- `GET /api/projects` — List user's projects
- `POST /api/projects` — Create project
- `GET /api/projects/[id]` — Project detail with branding, members, form fields
- `PATCH /api/projects/[id]` — Update project settings
- `DELETE /api/projects/[id]` — Delete project (cascade)
- `GET/PATCH /api/projects/[id]/branding` — Branding management
- `GET/PUT /api/projects/[id]/fields` — Form fields management
- `GET/POST/DELETE /api/projects/[id]/members` — Team member management
- `GET/PUT /api/projects/[id]/working-hours` — Working hours per member

### Invites
- `GET /api/invites/[token]` — Validate invite
- `POST /api/invites/[token]` — Accept invite

### Booking (Public)
- `GET /api/book/[slug]/availability` — Available time slots
- `POST /api/book/[slug]` — Create booking

### Bookings Management
- `GET /api/bookings` — List bookings (filterable by project)
- `DELETE /api/bookings/[id]` — Cancel booking

### Accounts & Settings
- `GET/POST/DELETE /api/accounts` — Google account management
- `PATCH /api/settings` — User settings

---

## 8. Email Notifications

Built with React Email templates, sent via Resend:

| Email | Recipient | Trigger |
|-------|-----------|---------|
| Booking confirmation | Client | Booking created |
| New booking notification | All project members | Booking created |
| Cancellation notice | Client + all members | Booking cancelled |
| Team invite | Invitee | Owner sends invite |

---

## 9. Security Requirements

- Google OAuth tokens encrypted at rest (AES-256-GCM) with random IVs
- Session via httpOnly, secure, sameSite=lax cookie
- All Calendar API calls server-side only — clients never see tokens
- Auth verified server-side in every API route and server component
- Input validation on all API endpoints (types, formats, lengths)
- Slug uniqueness enforced at DB level
- Project access gated by membership check
- Mutating operations restricted to project owners
- Non-member access returns 404 (not 403) to prevent enumeration

---

## 10. Non-Functional Requirements

- **Performance:** Availability results cached for 5 minutes. Dashboard queries should use aggregation (not N+1).
- **Accessibility:** WCAG 2.1 Level AA. All interactive elements keyboard-navigable with proper ARIA labels.
- **Responsive:** Mobile-first design for booking pages; dashboard optimized for desktop.
- **Error Handling:** Global error boundary, custom 404 pages, graceful token expiry handling.
- **Deployment:** Hosted on Vultr, live at [https://qcal.online](https://qcal.online). Environment variable validation at startup.
- **Security Headers:** CSP, X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security, Referrer-Policy.

---

## 11. Implementation Phases

| Phase | Tasks | Description |
|-------|-------|-------------|
| 1 | 1-3 | Scaffolding, DB schema, encryption |
| 2 | 4-6 | Authentication ( Google OAuth) |
| 3 | 7-13 | Dashboard, project CRUD, branding, form fields, members, accounts, settings |
| 4 | 14-16 | Availability engine (FreeBusy, algorithm, API) |
| 5 | 17-18 | Client booking experience |
| 6 | 19-20 | Email notifications, booking management |
| 7 | 21-22 | Landing page, error handling, polish |
