import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

// ---------------------------------------------------------------------------
// users
// ---------------------------------------------------------------------------
export const users = sqliteTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  googleId: text("google_id").notNull().unique(),
  timezone: text("timezone"),
  syncEnabled: integer("sync_enabled").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const usersRelations = relations(users, ({ many }) => ({
  googleAccounts: many(googleAccounts),
  projectMembers: many(projectMembers),
}));

// ---------------------------------------------------------------------------
// googleAccounts
// ---------------------------------------------------------------------------
export const googleAccounts = sqliteTable("google_accounts", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  googleEmail: text("google_email").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token").notNull(),
  tokenExpiresAt: integer("token_expires_at").notNull(),
  calendarId: text("calendar_id").notNull().default("primary"),
  isPrimary: integer("is_primary").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const googleAccountsRelations = relations(
  googleAccounts,
  ({ one, many }) => ({
    user: one(users, {
      fields: [googleAccounts.userId],
      references: [users.id],
    }),
    projectMembers: many(projectMembers),
  }),
);

// ---------------------------------------------------------------------------
// projects
// ---------------------------------------------------------------------------
export const projects = sqliteTable("projects", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  ownerId: text("owner_id")
    .notNull()
    .references(() => users.id),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  durations: text("durations").notNull().default("[15,30,60]"),
  timezone: text("timezone").notNull(),
  availabilityWindow: integer("availability_window").notNull(),
  bufferMinutes: integer("buffer_minutes").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(users, {
    fields: [projects.ownerId],
    references: [users.id],
  }),
  branding: one(projectBranding, {
    fields: [projects.id],
    references: [projectBranding.projectId],
  }),
  members: many(projectMembers),
  bookingFormFields: many(bookingFormFields),
  bookings: many(bookings),
  invites: many(invites),
}));

// ---------------------------------------------------------------------------
// projectBranding (1:1 with projects)
// ---------------------------------------------------------------------------
export const projectBranding = sqliteTable("project_branding", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id),
  primaryColor: text("primary_color").notNull().default("#2563eb"),
  logoUrl: text("logo_url"),
  bannerUrl: text("banner_url"),
  customText: text("custom_text"),
});

export const projectBrandingRelations = relations(
  projectBranding,
  ({ one }) => ({
    project: one(projects, {
      fields: [projectBranding.projectId],
      references: [projects.id],
    }),
  }),
);

// ---------------------------------------------------------------------------
// projectMembers
// ---------------------------------------------------------------------------
export const projectMembers = sqliteTable("project_members", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  googleAccountId: text("google_account_id")
    .notNull()
    .references(() => googleAccounts.id),
  role: text("role", { enum: ["owner", "member"] }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const projectMembersRelations = relations(
  projectMembers,
  ({ one, many }) => ({
    project: one(projects, {
      fields: [projectMembers.projectId],
      references: [projects.id],
    }),
    user: one(users, {
      fields: [projectMembers.userId],
      references: [users.id],
    }),
    googleAccount: one(googleAccounts, {
      fields: [projectMembers.googleAccountId],
      references: [googleAccounts.id],
    }),
    workingHours: many(projectWorkingHours),
  }),
);

// ---------------------------------------------------------------------------
// projectWorkingHours
// ---------------------------------------------------------------------------
export const projectWorkingHours = sqliteTable("project_working_hours", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectMemberId: text("project_member_id")
    .notNull()
    .references(() => projectMembers.id),
  dayOfWeek: integer("day_of_week").notNull(), // 0-6 (Sunday-Saturday)
  startTime: text("start_time").notNull(), // "HH:MM"
  endTime: text("end_time").notNull(), // "HH:MM"
});

export const projectWorkingHoursRelations = relations(
  projectWorkingHours,
  ({ one }) => ({
    projectMember: one(projectMembers, {
      fields: [projectWorkingHours.projectMemberId],
      references: [projectMembers.id],
    }),
  }),
);

// ---------------------------------------------------------------------------
// bookingFormFields
// ---------------------------------------------------------------------------
export const bookingFormFields = sqliteTable("booking_form_fields", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  label: text("label").notNull(),
  type: text("type", { enum: ["text", "email", "phone", "textarea"] }).notNull(),
  required: integer("required").notNull().default(0),
  sortOrder: integer("sort_order").notNull(),
});

export const bookingFormFieldsRelations = relations(
  bookingFormFields,
  ({ one }) => ({
    project: one(projects, {
      fields: [bookingFormFields.projectId],
      references: [projects.id],
    }),
  }),
);

// ---------------------------------------------------------------------------
// bookings
// ---------------------------------------------------------------------------
export const bookings = sqliteTable("bookings", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  startTime: integer("start_time").notNull(), // unix timestamp
  endTime: integer("end_time").notNull(), // unix timestamp
  duration: integer("duration").notNull(), // minutes
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email").notNull(),
  formData: text("form_data").notNull().default("{}"), // JSON
  googleEventId: text("google_event_id"),
  status: text("status", { enum: ["confirmed", "cancelled"] })
    .notNull()
    .default("confirmed"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const bookingsRelations = relations(bookings, ({ one }) => ({
  project: one(projects, {
    fields: [bookings.projectId],
    references: [projects.id],
  }),
}));

// ---------------------------------------------------------------------------
// invites
// ---------------------------------------------------------------------------
export const invites = sqliteTable("invites", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  projectId: text("project_id")
    .notNull()
    .references(() => projects.id),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  status: text("status", { enum: ["pending", "accepted", "expired"] })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const invitesRelations = relations(invites, ({ one }) => ({
  project: one(projects, {
    fields: [invites.projectId],
    references: [projects.id],
  }),
}));

// ---------------------------------------------------------------------------
// memberBlockingCalendars
// ---------------------------------------------------------------------------
export const memberBlockingCalendars = sqliteTable(
  "member_blocking_calendars",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    projectMemberId: text("project_member_id")
      .notNull()
      .references(() => projectMembers.id),
    googleAccountId: text("google_account_id")
      .notNull()
      .references(() => googleAccounts.id),
    calendarId: text("calendar_id").notNull().default("primary"),
  },
);

export const memberBlockingCalendarsRelations = relations(
  memberBlockingCalendars,
  ({ one }) => ({
    projectMember: one(projectMembers, {
      fields: [memberBlockingCalendars.projectMemberId],
      references: [projectMembers.id],
    }),
    googleAccount: one(googleAccounts, {
      fields: [memberBlockingCalendars.googleAccountId],
      references: [googleAccounts.id],
    }),
  }),
);

// ---------------------------------------------------------------------------
// syncedEvents
// ---------------------------------------------------------------------------
export const syncedEvents = sqliteTable("synced_events", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  sourceGoogleAccountId: text("source_google_account_id")
    .notNull()
    .references(() => googleAccounts.id),
  sourceCalendarId: text("source_calendar_id").notNull(),
  sourceEventId: text("source_event_id").notNull(),
  targetGoogleAccountId: text("target_google_account_id")
    .notNull()
    .references(() => googleAccounts.id),
  targetCalendarId: text("target_calendar_id").notNull(),
  targetEventId: text("target_event_id").notNull(),
  sourceUpdated: text("source_updated"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const syncedEventsRelations = relations(syncedEvents, ({ one }) => ({
  user: one(users, {
    fields: [syncedEvents.userId],
    references: [users.id],
  }),
  sourceGoogleAccount: one(googleAccounts, {
    fields: [syncedEvents.sourceGoogleAccountId],
    references: [googleAccounts.id],
  }),
  targetGoogleAccount: one(googleAccounts, {
    fields: [syncedEvents.targetGoogleAccountId],
    references: [googleAccounts.id],
  }),
}));

// ---------------------------------------------------------------------------
// syncCursors
// ---------------------------------------------------------------------------
export const syncCursors = sqliteTable("sync_cursors", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  googleAccountId: text("google_account_id")
    .notNull()
    .unique()
    .references(() => googleAccounts.id),
  syncToken: text("sync_token").notNull(),
  lastSyncAt: integer("last_sync_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
