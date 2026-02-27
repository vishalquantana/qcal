# qcal Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a group scheduling web app with branded booking links, multi-person availability, and Google Calendar integration.

**Architecture:** Next.js App Router with Firebase Auth for Google OAuth, Turso (libSQL) + Drizzle ORM for data, Google Calendar API for availability/events, Resend for emails. Client-facing booking pages are public; dashboard is authenticated.

**Tech Stack:** Next.js 14+, Tailwind CSS, shadcn/ui, Firebase Auth, Turso, Drizzle ORM, Google Calendar API, Resend, React Email, Vercel

---

## Phase 1: Project Scaffolding & Database

### Task 1: Initialize Next.js Project

**Files:**
- Create: `package.json`, `next.config.js`, `tailwind.config.ts`, `tsconfig.json`, `src/app/layout.tsx`, `src/app/page.tsx`

**Step 1: Scaffold Next.js with Tailwind**

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm
```

**Step 2: Install core dependencies**

```bash
npm install firebase firebase-admin googleapis @libsql/client drizzle-orm resend @react-email/components
npm install -D drizzle-kit dotenv
```

**Step 3: Install shadcn/ui**

```bash
npx shadcn@latest init -d
npx shadcn@latest add button card input label select textarea dialog tabs badge separator avatar dropdown-menu calendar popover toast form
```

**Step 4: Create env template**

Create `.env.local.example`:
```
# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
FIREBASE_ADMIN_PRIVATE_KEY=
FIREBASE_ADMIN_CLIENT_EMAIL=

# Turso
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=

# Google
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Encryption
TOKEN_ENCRYPTION_KEY=

# Resend
RESEND_API_KEY=

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Step 5: Add .gitignore entries and commit**

Ensure `.env.local` is in `.gitignore`. Commit: `feat: scaffold Next.js project with dependencies`

---

### Task 2: Database Schema with Drizzle

**Files:**
- Create: `src/lib/db/schema.ts`
- Create: `src/lib/db/index.ts`
- Create: `drizzle.config.ts`

**Step 1: Create Drizzle config**

Create `drizzle.config.ts`:
```typescript
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN,
  },
});
```

**Step 2: Create database connection**

Create `src/lib/db/index.ts`:
```typescript
import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";

const client = createClient({
  url: process.env.TURSO_DATABASE_URL!,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export const db = drizzle(client, { schema });
```

**Step 3: Create full schema**

Create `src/lib/db/schema.ts` with all tables from the design doc:
- users
- googleAccounts (with encrypted token fields)
- projects (with durations JSON, timezone, availabilityWindow, bufferMinutes)
- projectBranding (1:1 with projects)
- projectMembers (composite key: projectId + userId)
- projectWorkingHours
- bookingFormFields
- bookings
- invites (projectId, email, token, status, createdAt)

Use Drizzle's `sqliteTable`, proper foreign keys, and relations.

**Step 4: Generate and run migration**

```bash
npx drizzle-kit generate
npx drizzle-kit push
```

**Step 5: Commit**

`feat: add Turso database schema with Drizzle ORM`

---

### Task 3: Token Encryption Utility

**Files:**
- Create: `src/lib/crypto.ts`
- Create: `src/lib/__tests__/crypto.test.ts`

**Step 1: Write failing test**

```typescript
import { encrypt, decrypt } from "../crypto";

describe("token encryption", () => {
  it("encrypts and decrypts a token", () => {
    const token = "ya29.test-access-token-12345";
    const encrypted = encrypt(token);
    expect(encrypted).not.toBe(token);
    const decrypted = decrypt(encrypted);
    expect(decrypted).toBe(token);
  });

  it("produces different ciphertext each time (random IV)", () => {
    const token = "test-token";
    expect(encrypt(token)).not.toBe(encrypt(token));
  });
});
```

**Step 2: Install test deps and run to verify failure**

```bash
npm install -D vitest @vitejs/plugin-react
```

Add `vitest.config.ts`. Run: `npx vitest run src/lib/__tests__/crypto.test.ts` — expect FAIL.

**Step 3: Implement AES-256-GCM encryption**

Create `src/lib/crypto.ts` using Node.js `crypto` module with AES-256-GCM, random IV, auth tag. Key from `TOKEN_ENCRYPTION_KEY` env var.

**Step 4: Run tests — expect PASS**

**Step 5: Commit**

`feat: add AES-256-GCM token encryption for Google OAuth tokens`

---

## Phase 2: Authentication

### Task 4: Firebase Auth Setup

**Files:**
- Create: `src/lib/firebase/client.ts`
- Create: `src/lib/firebase/admin.ts`
- Create: `src/lib/auth/session.ts`

**Step 1: Create Firebase client config**

`src/lib/firebase/client.ts` — initialize Firebase app with public env vars, export `auth` and `storage`.

**Step 2: Create Firebase Admin config**

`src/lib/firebase/admin.ts` — initialize admin SDK with service account credentials. Export `adminAuth`.

**Step 3: Create session helpers**

`src/lib/auth/session.ts`:
- `verifySession(token: string)` — verify Firebase ID token using admin SDK
- `getCurrentUser(request)` — extract token from cookie, verify, return user
- Use HTTP-only cookie named `__session` for the Firebase ID token

**Step 4: Commit**

`feat: add Firebase Auth client and admin configuration`

---

### Task 5: Google OAuth with Calendar Scopes

**Files:**
- Create: `src/lib/auth/google.ts`
- Create: `src/app/api/auth/callback/route.ts`
- Create: `src/app/api/auth/session/route.ts`

**Step 1: Create Google OAuth helper**

`src/lib/auth/google.ts`:
- `getGoogleAuthUrl(state?)` — build OAuth2 consent URL with scopes: `calendar.readonly`, `calendar.events`, `userinfo.email`, `userinfo.profile`. Use `access_type=offline` and `prompt=consent`.
- `exchangeCodeForTokens(code)` — exchange auth code for access + refresh tokens using googleapis OAuth2Client.

**Step 2: Create auth callback API route**

`src/app/api/auth/callback/route.ts`:
- Receives Google OAuth callback with `code` param
- Exchanges code for tokens
- Creates/updates user record + googleAccount in Turso (encrypt tokens before storing)
- Signs user into Firebase Auth (create custom token if needed)
- Sets session cookie
- Redirects to `/dashboard` (or `/onboarding` for new users)

**Step 3: Create session API route**

`src/app/api/auth/session/route.ts`:
- POST: sets session cookie from Firebase ID token
- DELETE: clears session cookie (logout)

**Step 4: Commit**

`feat: add Google OAuth flow with calendar scopes and session management`

---

### Task 6: Login & Onboarding Pages

**Files:**
- Create: `src/app/login/page.tsx`
- Create: `src/app/onboarding/page.tsx`
- Create: `src/components/auth/login-button.tsx`

**Step 1: Build login page**

Simple page with Google sign-in button. Button calls `getGoogleAuthUrl()` and redirects.

**Step 2: Build onboarding page**

After first sign-in: shows connected Google account, timezone selector (auto-detect from browser), "Continue to Dashboard" button that saves timezone and redirects.

**Step 3: Create auth middleware**

Create `src/middleware.ts` — protect `/dashboard/*` routes. Redirect to `/login` if no session. Redirect to `/onboarding` if user hasn't completed setup.

**Step 4: Commit**

`feat: add login page, onboarding flow, and auth middleware`

---

## Phase 3: Dashboard & Projects

### Task 7: Dashboard Layout

**Files:**
- Create: `src/app/dashboard/layout.tsx`
- Create: `src/components/dashboard/sidebar.tsx`
- Create: `src/components/dashboard/header.tsx`

**Step 1: Build dashboard layout**

Sidebar with nav links (Projects, Accounts, Settings). Header with user avatar + logout. Main content area. Use shadcn/ui components.

**Step 2: Build dashboard home page**

`src/app/dashboard/page.tsx` — shows list of user's projects as cards + upcoming bookings. Empty state if no projects with CTA to create one.

**Step 3: Commit**

`feat: add dashboard layout with sidebar navigation`

---

### Task 8: Project CRUD

**Files:**
- Create: `src/app/api/projects/route.ts` (GET list, POST create)
- Create: `src/app/api/projects/[id]/route.ts` (GET, PATCH, DELETE)
- Create: `src/app/dashboard/projects/new/page.tsx`
- Create: `src/app/dashboard/projects/[id]/page.tsx`

**Step 1: Build project API routes**

POST `/api/projects`:
- Validate: name, slug (unique), durations array, timezone, availabilityWindow, bufferMinutes
- Create project + projectBranding (defaults) + projectMember (owner)
- Return project

GET `/api/projects`:
- Return all projects where user is a member

PATCH `/api/projects/[id]`:
- Update project fields (verify user is owner)

DELETE `/api/projects/[id]`:
- Soft delete or hard delete (verify owner)

**Step 2: Build "Create Project" form page**

`src/app/dashboard/projects/new/page.tsx`:
- Form fields: name, slug (auto-generated from name, editable), duration checkboxes (15/30/45/60 min), timezone (default from user), availability window (days), buffer (minutes)
- Select which Google calendar(s) to use
- On submit: POST to API, redirect to project detail

**Step 3: Build project detail page**

`src/app/dashboard/projects/[id]/page.tsx`:
- Tabs: Overview, Branding, Form Fields, Members
- Overview: project settings, shareable link with copy button, upcoming bookings
- Edit inline or via modal

**Step 4: Commit**

`feat: add project CRUD with creation form and detail page`

---

### Task 9: Project Branding

**Files:**
- Create: `src/app/api/projects/[id]/branding/route.ts`
- Create: `src/app/dashboard/projects/[id]/branding/page.tsx`
- Create: `src/lib/storage.ts`

**Step 1: Create file upload helper**

`src/lib/storage.ts` — upload to Firebase Storage, return public URL. Handle logo + banner images.

**Step 2: Build branding API**

PATCH `/api/projects/[id]/branding`:
- Accept: primaryColor, customText, logoUrl, bannerUrl
- Update projectBranding record

**Step 3: Build branding editor page**

Color picker, text input for welcome message, file upload for logo and banner. Live preview of how the booking page will look.

**Step 4: Commit**

`feat: add project branding customization with file uploads`

---

### Task 10: Booking Form Fields Configuration

**Files:**
- Create: `src/app/api/projects/[id]/fields/route.ts`
- Create: `src/app/dashboard/projects/[id]/form/page.tsx`

**Step 1: Build form fields API**

GET: return fields for project (sorted by sortOrder)
PUT: replace all fields (accept array of {label, type, required, sortOrder})

**Step 2: Build form fields editor**

Drag-and-drop list of fields. Each field: label input, type selector, required toggle. Add/remove fields. Name + Email are locked (always present, always required).

**Step 3: Commit**

`feat: add customizable booking form fields`

---

### Task 11: Team Members & Invites

**Files:**
- Create: `src/app/api/projects/[id]/members/route.ts`
- Create: `src/app/api/invites/[token]/route.ts`
- Create: `src/app/dashboard/projects/[id]/members/page.tsx`
- Create: `src/app/invite/[token]/page.tsx`

**Step 1: Build invite API**

POST `/api/projects/[id]/members`:
- Accept: email
- Create invite record with unique token
- Send invite email via Resend with link: `/invite/[token]`

GET `/api/projects/[id]/members`:
- Return members + pending invites

DELETE `/api/projects/[id]/members`:
- Remove member from project (owner only)

**Step 2: Build invite acceptance flow**

GET `/api/invites/[token]`:
- Validate token, return project info

`src/app/invite/[token]/page.tsx`:
- If not logged in: show project name + "Sign in with Google to join"
- If logged in: show calendar selector + "Join Project" button
- On accept: create projectMember, mark invite as accepted

**Step 3: Build members management page**

List of current members (with role badges). Pending invites. "Invite Member" button with email input. Remove member button (owner only).

**Step 4: Commit**

`feat: add team member invites and management`

---

### Task 12: Google Account Management

**Files:**
- Create: `src/app/api/accounts/route.ts`
- Create: `src/app/api/accounts/[id]/route.ts`
- Create: `src/app/dashboard/accounts/page.tsx`

**Step 1: Build accounts API**

GET `/api/accounts`: list user's linked Google accounts
POST `/api/accounts`: initiate linking another Google account (redirect to OAuth with `prompt=consent`)
DELETE `/api/accounts/[id]`: unlink account (delete tokens, only if not used in active projects)

**Step 2: Build accounts page**

List linked accounts with email + connection status. "Link Another Account" button. Unlink button (with warning if used in projects).

**Step 3: Commit**

`feat: add Google account management (link/unlink multiple accounts)`

---

### Task 13: Working Hours & User Settings

**Files:**
- Create: `src/app/api/settings/route.ts`
- Create: `src/app/api/projects/[id]/working-hours/route.ts`
- Create: `src/app/dashboard/settings/page.tsx`

**Step 1: Build settings API**

PATCH `/api/settings`: update user timezone

**Step 2: Build working hours API**

GET/PUT `/api/projects/[id]/working-hours`:
- Per-member working hours for a project
- Array of {dayOfWeek: 0-6, startTime: "09:00", endTime: "17:00"}
- Default: Mon-Fri 9am-5pm

**Step 3: Build settings page**

Timezone selector. Per-project working hours grid (day × start/end time). Toggle days on/off.

**Step 4: Commit**

`feat: add user settings and working hours configuration`

---

## Phase 4: Availability Engine

### Task 14: Google Calendar FreeBusy Integration

**Files:**
- Create: `src/lib/google/calendar.ts`
- Create: `src/lib/__tests__/calendar.test.ts`

**Step 1: Write failing test for token refresh**

```typescript
describe("getValidAccessToken", () => {
  it("returns existing token if not expired", async () => { ... });
  it("refreshes and persists new token if expired", async () => { ... });
});
```

**Step 2: Implement token refresh**

`getValidAccessToken(googleAccount)`: check if token is expired, refresh if needed using `googleapis` OAuth2Client, update encrypted token in DB.

**Step 3: Implement FreeBusy query**

`getFreeBusy(googleAccounts[], timeMin, timeMax)`:
- For each account, get valid access token
- Call Google Calendar FreeBusy API with all calendar IDs
- Return array of busy periods per calendar

**Step 4: Run tests, commit**

`feat: add Google Calendar FreeBusy integration with token refresh`

---

### Task 15: Availability Slot Generation

**Files:**
- Create: `src/lib/availability.ts`
- Create: `src/lib/__tests__/availability.test.ts`

**Step 1: Write comprehensive failing tests**

```typescript
describe("generateAvailableSlots", () => {
  it("returns slots where all members are free", () => { ... });
  it("excludes slots where any member is busy", () => { ... });
  it("respects working hours", () => { ... });
  it("applies buffer time between slots", () => { ... });
  it("handles timezone conversions", () => { ... });
  it("respects availability window", () => { ... });
  it("returns empty array when no slots available", () => { ... });
});
```

**Step 2: Implement slot generation**

`generateAvailableSlots(config)`:
- Input: date range, duration, busy periods (per member), working hours (per member), buffer minutes, timezone
- Generate candidate slots at regular intervals (e.g., every 15 min)
- Filter: within working hours for ALL members
- Filter: not overlapping any member's busy periods
- Filter: buffer time respected (no slot starts within bufferMinutes of another's end)
- Return sorted array of {start, end} in UTC

**Step 3: Run tests until all pass**

**Step 4: Commit**

`feat: add availability slot generation algorithm`

---

### Task 16: Availability API Endpoint

**Files:**
- Create: `src/app/api/book/[slug]/availability/route.ts`

**Step 1: Build availability API**

GET `/api/book/[slug]/availability?date=2026-03-01&duration=30`:
- Look up project by slug
- Get all project members + their Google accounts
- Fetch FreeBusy for the date range
- Get working hours for each member
- Run slot generation
- Return available slots as JSON
- Cache response for 5 minutes (use Next.js revalidation or in-memory cache)

**Step 2: Test manually with a real project**

**Step 3: Commit**

`feat: add availability API endpoint for booking pages`

---

## Phase 5: Client Booking Experience

### Task 17: Branded Booking Page

**Files:**
- Create: `src/app/book/[slug]/page.tsx`
- Create: `src/components/booking/availability-calendar.tsx`
- Create: `src/components/booking/time-slots.tsx`
- Create: `src/components/booking/booking-form.tsx`
- Create: `src/components/booking/branded-layout.tsx`

**Step 1: Build branded layout component**

Reads project branding (color, logo, banner, text). Renders a branded wrapper: banner at top, logo, welcome text, primary color applied via CSS variables.

**Step 2: Build availability calendar**

Date picker (using shadcn calendar). On date select: fetch available slots from API. Show loading state while fetching.

**Step 3: Build time slots component**

Grid of available time buttons for selected date. Grouped by morning/afternoon/evening. Show times in client's local timezone.

**Step 4: Build booking form**

After slot selected: show form with project's custom fields (name + email always, plus configured custom fields). Duration selector if multiple durations offered. Submit button.

**Step 5: Wire it all together in the page**

`src/app/book/[slug]/page.tsx`:
- Server component: fetch project + branding by slug (404 if not found)
- Client components: calendar → slots → form flow
- On submit: POST to booking API

**Step 6: Commit**

`feat: add branded client booking page with availability calendar`

---

### Task 18: Booking Creation & Calendar Events

**Files:**
- Create: `src/app/api/book/[slug]/route.ts`
- Create: `src/lib/google/events.ts`

**Step 1: Implement event creation**

`src/lib/google/events.ts`:
- `createCalendarEvent(googleAccount, eventDetails)`: create Google Calendar event with attendees using Calendar API
- `deleteCalendarEvent(googleAccount, eventId)`: delete event

**Step 2: Build booking API**

POST `/api/book/[slug]`:
- Validate: slot is still available (re-check FreeBusy to prevent double-booking)
- Create booking record in Turso
- Create Google Calendar event on each member's calendar (with client as attendee)
- Store event ID in booking record
- Send confirmation email to client
- Send notification email to all members
- Return booking confirmation

**Step 3: Build confirmation page**

`src/app/book/[slug]/confirm/page.tsx`:
- Show booking details: date, time, duration, who they're meeting
- "Add to Calendar" link (.ics download)
- Branded with project colors

**Step 4: Commit**

`feat: add booking creation with Google Calendar events`

---

### Task 19: Email Notifications

**Files:**
- Create: `src/lib/email/index.ts`
- Create: `src/lib/email/templates/booking-confirmation.tsx`
- Create: `src/lib/email/templates/booking-notification.tsx`
- Create: `src/lib/email/templates/booking-cancellation.tsx`
- Create: `src/lib/email/templates/team-invite.tsx`

**Step 1: Create email sending helper**

`src/lib/email/index.ts`: wrapper around Resend client. `sendEmail(to, subject, reactComponent)`.

**Step 2: Create email templates**

Using React Email components:
- **Booking confirmation** (to client): date/time, duration, team member names, .ics attachment link
- **Booking notification** (to members): client name/email, date/time, custom form data
- **Cancellation** (to all): booking that was cancelled
- **Team invite** (to invitee): project name, who invited them, accept link

**Step 3: Commit**

`feat: add email notification templates with Resend`

---

## Phase 6: Booking Management

### Task 20: Dashboard Bookings View

**Files:**
- Create: `src/app/api/bookings/route.ts`
- Modify: `src/app/dashboard/page.tsx`
- Modify: `src/app/dashboard/projects/[id]/page.tsx`

**Step 1: Build bookings API**

GET `/api/bookings?projectId=X`: return upcoming bookings for project
DELETE `/api/bookings/[id]`: cancel booking (verify user is project member)
- Delete Google Calendar event from all members
- Send cancellation emails
- Update booking status to "cancelled"

**Step 2: Add bookings to dashboard**

Dashboard home: show upcoming bookings across all projects (next 7 days).
Project detail: show all upcoming bookings for that project. Cancel button with confirmation dialog.

**Step 3: Commit**

`feat: add booking management with cancellation support`

---

## Phase 7: Landing Page & Polish

### Task 21: Landing Page

**Files:**
- Create: `src/app/(public)/page.tsx` (move from `src/app/page.tsx`)

**Step 1: Build landing page**

Hero section: headline, subheadline, CTA button ("Get Started — Free").
Features section: 3-4 feature cards (group scheduling, branded links, easy booking, calendar sync).
How it works: 3-step visual (Create link → Share → Get booked).
Footer with links.

**Step 2: Commit**

`feat: add landing page`

---

### Task 22: Error Handling & Edge Cases

**Files:**
- Modify: various files

**Step 1: Add error boundaries**

- `src/app/error.tsx` — global error page
- `src/app/not-found.tsx` — 404 page
- `src/app/book/[slug]/not-found.tsx` — booking page 404

**Step 2: Handle token expiry gracefully**

If a Google token can't be refreshed (user revoked access), show a "Reconnect Google Account" prompt on the dashboard.

**Step 3: Add loading states**

Loading skeletons for dashboard, booking page, and all data-fetching pages.

**Step 4: Commit**

`feat: add error handling, loading states, and edge case handling`

---

## Execution Notes

**Environment setup required before starting:**
1. Create a Google Cloud project, enable Calendar API, create OAuth credentials
2. Create a Firebase project, enable Auth with Google provider
3. Create a Turso database
4. Create a Resend account
5. Fill in `.env.local` with all credentials

**Testing strategy:**
- Unit tests (Vitest) for: crypto, availability algorithm, slot generation
- Manual testing for: OAuth flows, Calendar API integration, email sending
- Each task should be verified working before moving to the next

**Key risks:**
- Google OAuth token management is the most complex piece — test thoroughly
- FreeBusy API rate limits — implement caching early
- Double-booking prevention — always re-verify availability before confirming
