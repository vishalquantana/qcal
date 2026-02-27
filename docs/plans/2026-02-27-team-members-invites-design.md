# Task 11: Team Members & Invites — Design

## Overview

Allow project owners to invite team members by email. Invitees receive an email with a unique link, sign in with Google, select a calendar, and join the project. Their availability merges into the shared booking link.

## API Routes

### `POST /api/projects/[id]/members` — Send invite
- Owner-only; validates email format
- Rejects if already a member or has a pending invite
- Creates invite record with crypto.randomUUID() token
- Sends invite email via Resend
- Returns invite object

### `GET /api/projects/[id]/members` — List members + invites
- Any member can read
- Returns `{ members: [...], invites: [...] }`

### `DELETE /api/projects/[id]/members` — Remove member or revoke invite
- Owner-only; accepts `{ memberId }` or `{ inviteId }` in body
- Owner cannot remove themselves
- Deletes associated working hours when removing a member

### `GET /api/invites/[token]` — Validate invite
- Public (no auth required)
- Returns project name, invite status

### `POST /api/invites/[token]` — Accept invite
- Requires auth; accepts `{ googleAccountId }` in body
- Creates projectMember record with role "member"
- Marks invite as accepted

## Pages

### `/dashboard/projects/[id]/members` — Members management
- Server component: fetches project, membership, members, invites
- Client component: invite form, member list, pending invites list
- Owner sees invite form + remove/revoke buttons; members see read-only list

### `/invite/[token]` — Invite acceptance (public)
- Fetches invite via API
- Not logged in: shows project info + "Sign in with Google" CTA
- Logged in: shows Google account selector + "Join Project" button

## Email

### `src/lib/email.ts` — Resend client wrapper
- `sendEmail(to, subject, react)` using Resend SDK

### `src/lib/email/templates/team-invite.tsx` — Invite template
- Project name, accept link, brief description

## Middleware

Add `/invite` to PUBLIC_PATHS so `/invite/[token]` is accessible without auth.

## Files (7)
1. `src/lib/email.ts`
2. `src/lib/email/templates/team-invite.tsx`
3. `src/app/api/projects/[id]/members/route.ts`
4. `src/app/api/invites/[token]/route.ts`
5. `src/app/dashboard/projects/[id]/members/page.tsx`
6. `src/app/dashboard/projects/[id]/members/members-client.tsx`
7. `src/app/invite/[token]/page.tsx`

Plus one modification: `src/middleware.ts` (add `/invite` to public paths)
