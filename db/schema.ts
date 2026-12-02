import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import type { MockInterviewResult } from "@/types/dsa";

export const topicStatus = pgEnum("topic_status", ["not_started", "in_progress", "done"]);

export const activityKind = pgEnum("activity_kind", [
  "subtopic_checked",
  "subtopic_unchecked",
  "topic_completed",
  "topic_reopened",
]);

/** Content: a learning track. `id` is the stable slug used by content files. */
export const tracks = pgTable(
  "tracks",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull(),
    summary: text("summary").notNull(),
    footer: text("footer"),
    order: integer("order").notNull(),
    identityHue: integer("identity_hue").notNull(),
    sourceTitle: text("source_title"),
    sourceUrl: text("source_url"),
  },
  (table) => [index("tracks_order_idx").on(table.order)],
);

/** Content: phases belong to exactly one track. */
export const phases = pgTable(
  "phases",
  {
    id: text("id").primaryKey(),
    trackId: text("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull(),
    tip: text("tip").notNull().default(""),
    order: integer("order").notNull(),
  },
  (table) => [index("phases_track_order_idx").on(table.trackId, table.order)],
);

export const topics = pgTable(
  "topics",
  {
    id: text("id").primaryKey(),
    phaseId: text("phase_id")
      .notNull()
      .references(() => phases.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    durationWeeks: integer("duration_weeks").notNull(),
    order: integer("order").notNull(),
    tip: text("tip").notNull().default(""),
    outcome: text("outcome"),
    flow: text("flow"),
    estimated: boolean("estimated").notNull().default(false),
    linkedTopicId: text("linked_topic_id").references((): AnyPgColumn => topics.id, {
      onDelete: "set null",
    }),
    honestyNote: text("honesty_note"),
    /**
     * @deprecated Content/state split: read from `user_topic_state`.
     * Kept for one release as a rollback path.
     */
    status: topicStatus("status").notNull().default("not_started"),
    /** @deprecated Read from `user_topic_state`. */
    notes: text("notes").notNull().default(""),
  },
  (table) => [
    index("topics_phase_order_idx").on(table.phaseId, table.order),
    index("topics_linked_idx").on(table.linkedTopicId),
  ],
);

export const subtopics = pgTable(
  "subtopics",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** @deprecated Read from `user_subtopic_state`. */
    done: boolean("done").notNull().default(false),
    order: integer("order").notNull(),
  },
  (table) => [index("subtopics_topic_order_idx").on(table.topicId, table.order)],
);

export const resources = pgTable(
  "resources",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
  },
  (table) => [index("resources_topic_idx").on(table.topicId)],
);

/** State: one row per owner and topic. */
export const userTopicState = pgTable(
  "user_topic_state",
  {
    ownerId: text("owner_id").notNull(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    status: topicStatus("status").notNull().default("not_started"),
    notes: text("notes").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerId, table.topicId] }),
    index("user_topic_state_owner_idx").on(table.ownerId),
  ],
);

/** State: one row per owner and subtopic. */
export const userSubtopicState = pgTable(
  "user_subtopic_state",
  {
    ownerId: text("owner_id").notNull(),
    subtopicId: text("subtopic_id")
      .notNull()
      .references(() => subtopics.id, { onDelete: "cascade" }),
    done: boolean("done").notNull().default(false),
    doneAt: timestamp("done_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerId, table.subtopicId] }),
    index("user_subtopic_state_owner_idx").on(table.ownerId),
  ],
);

/** State: one start date per owner and track. */
export const trackSettings = pgTable(
  "track_settings",
  {
    ownerId: text("owner_id").notNull(),
    trackId: text("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    startDate: date("start_date", { mode: "string" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.trackId] })],
);

/**
 * @deprecated Single-user settings row. Superseded by `track_settings`.
 * Kept for one release as a rollback path.
 */
export const settings = pgTable("settings", {
  id: text("id").primaryKey().default("singleton"),
  startDate: date("start_date", { mode: "string" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const activity = pgTable(
  "activity",
  {
    id: serial("id").primaryKey(),
    ownerId: text("owner_id").notNull().default("guest-local"),
    kind: activityKind("kind").notNull(),
    topicId: text("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    subtopicId: text("subtopic_id").references(() => subtopics.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("activity_created_at_idx").on(table.createdAt),
    index("activity_owner_created_idx").on(table.ownerId, table.createdAt),
  ],
);

export const tracksRelations = relations(tracks, ({ many }) => ({
  phases: many(phases),
}));

export const phasesRelations = relations(phases, ({ one, many }) => ({
  track: one(tracks, {
    fields: [phases.trackId],
    references: [tracks.id],
  }),
  topics: many(topics),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  phase: one(phases, {
    fields: [topics.phaseId],
    references: [phases.id],
  }),
  linkedTopic: one(topics, {
    fields: [topics.linkedTopicId],
    references: [topics.id],
  }),
  subtopics: many(subtopics),
  resources: many(resources),
}));

export const subtopicsRelations = relations(subtopics, ({ one }) => ({
  topic: one(topics, {
    fields: [subtopics.topicId],
    references: [topics.id],
  }),
}));

export const resourcesRelations = relations(resources, ({ one }) => ({
  topic: one(topics, {
    fields: [resources.topicId],
    references: [topics.id],
  }),
}));

export type TrackRow = typeof tracks.$inferSelect;
export type PhaseRow = typeof phases.$inferSelect;
export type TopicRow = typeof topics.$inferSelect;
export type SubtopicRow = typeof subtopics.$inferSelect;
export type ResourceRow = typeof resources.$inferSelect;
export type SettingsRow = typeof settings.$inferSelect;
export type TrackSettingsRow = typeof trackSettings.$inferSelect;
export type UserTopicStateRow = typeof userTopicState.$inferSelect;
export type UserSubtopicStateRow = typeof userSubtopicState.$inferSelect;
export type ActivityRow = typeof activity.$inferSelect;
export type TopicStatus = (typeof topicStatus.enumValues)[number];
export type ActivityKind = (typeof activityKind.enumValues)[number];

// ---------------------------------------------------------------------------
// DSA Tracker Tables (additive)
// ---------------------------------------------------------------------------

export const dsaProblemStatus = pgEnum("dsa_problem_status", [
  "unseen",
  "attempted",
  "solved_with_help",
  "solved_clean",
  "mastered",
]);

export const dsaRevisionOutcome = pgEnum("dsa_revision_outcome", [
  "again",
  "hard",
  "good",
  "easy",
]);

export const dsaUserProblemProgress = pgTable(
  "dsa_user_problem_progress",
  {
    ownerId: text("owner_id").notNull(),
    problemId: integer("problem_id").notNull(),
    status: dsaProblemStatus("status").notNull().default("unseen"),
    firstSolvedAt: timestamp("first_solved_at", { withTimezone: true }),
    lastAttemptedAt: timestamp("last_attempted_at", { withTimezone: true }),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }),
    easeFactor: real("ease_factor").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    repetitionCount: integer("repetition_count").notNull().default(0),
    attemptCount: integer("attempt_count").notNull().default(0),
    revisionCount: integer("revision_count").notNull().default(0),
    personalNotes: text("personal_notes").notNull().default(""),
    codeSnippet: text("code_snippet").notNull().default(""),
    bookmarked: boolean("bookmarked").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerId, table.problemId] }),
    index("dsa_problem_progress_owner_idx").on(table.ownerId),
    index("dsa_problem_progress_review_idx").on(table.ownerId, table.nextReviewAt),
  ],
);

export const dsaProblemAttempts = pgTable(
  "dsa_problem_attempts",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    problemId: integer("problem_id").notNull(),
    attemptedAt: timestamp("attempted_at", { withTimezone: true }).notNull(),
    statusAfter: dsaProblemStatus("status_after").notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(0),
    usedHint: boolean("used_hint").notNull().default(false),
    passedAllTests: boolean("passed_all_tests").notNull().default(false),
    language: text("language").notNull().default("python"),
    complexityNotes: text("complexity_notes").notNull().default(""),
    notes: text("notes").notNull().default(""),
  },
  (table) => [
    index("dsa_problem_attempts_owner_problem_idx").on(table.ownerId, table.problemId),
    index("dsa_problem_attempts_owner_time_idx").on(table.ownerId, table.attemptedAt),
  ],
);

export const dsaRevisionAttempts = pgTable(
  "dsa_revision_attempts",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    problemId: integer("problem_id").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull(),
    outcome: dsaRevisionOutcome("outcome").notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(0),
    confidenceScore: integer("confidence_score").notNull().default(3),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }).notNull(),
    notes: text("notes").notNull().default(""),
  },
  (table) => [
    index("dsa_revision_attempts_owner_problem_idx").on(table.ownerId, table.problemId),
    index("dsa_revision_attempts_owner_time_idx").on(table.ownerId, table.reviewedAt),
  ],
);

export const dsaLessonProgress = pgTable(
  "dsa_lesson_progress",
  {
    ownerId: text("owner_id").notNull(),
    lessonId: text("lesson_id").notNull(),
    phaseOrder: integer("phase_order").notNull(),
    completed: boolean("completed").notNull().default(false),
    completedSections: jsonb("completed_sections")
      .$type<string[]>()
      .notNull()
      .default([]),
    lastVisitedAt: timestamp("last_visited_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerId, table.lessonId] }),
    index("dsa_lesson_progress_owner_idx").on(table.ownerId),
  ],
);

export const dsaDailyActivity = pgTable(
  "dsa_daily_activity",
  {
    ownerId: text("owner_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    problemsSolved: integer("problems_solved").notNull().default(0),
    problemsAttempted: integer("problems_attempted").notNull().default(0),
    revisionsCompleted: integer("revisions_completed").notNull().default(0),
    lessonsCompleted: integer("lessons_completed").notNull().default(0),
    minutesStudied: integer("minutes_studied").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.ownerId, table.date] }),
    index("dsa_daily_activity_owner_idx").on(table.ownerId),
  ],
);

export const dsaStudyGoals = pgTable("dsa_study_goals", {
  ownerId: text("owner_id").primaryKey(),
  dailyProblemTarget: integer("daily_problem_target").notNull().default(2),
  weeklyProblemTarget: integer("weekly_problem_target").notNull().default(10),
  dailyMinutesTarget: integer("daily_minutes_target").notNull().default(60),
  targetDate: date("target_date", { mode: "string" }),
  interviewFocus: text("interview_focus").notNull().default("general"),
  preferredLanguage: text("preferred_language").notNull().default("python"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dsaMockInterviews = pgTable(
  "dsa_mock_interviews",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    durationMinutes: integer("duration_minutes").notNull(),
    problemIds: jsonb("problem_ids").$type<number[]>().notNull(),
    results: jsonb("results").$type<MockInterviewResult[]>().notNull().default([]),
    overallScore: real("overall_score"),
    notes: text("notes").notNull().default(""),
    sandboxMetadata: jsonb("sandbox_metadata").$type<Record<string, unknown> | null>(),
  },
  (table) => [
    index("dsa_mock_interviews_owner_time_idx").on(table.ownerId, table.startedAt),
  ],
);

export type DsaUserProblemProgressRow = typeof dsaUserProblemProgress.$inferSelect;
export type DsaProblemAttemptRow = typeof dsaProblemAttempts.$inferSelect;
export type DsaRevisionAttemptRow = typeof dsaRevisionAttempts.$inferSelect;
export type DsaLessonProgressRow = typeof dsaLessonProgress.$inferSelect;
export type DsaDailyActivityRow = typeof dsaDailyActivity.$inferSelect;
export type DsaStudyGoalsRow = typeof dsaStudyGoals.$inferSelect;
export type DsaMockInterviewRow = typeof dsaMockInterviews.$inferSelect;

// ---------------------------------------------------------------------------
// Auth Tables (Magic Link + Sessions)
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sessions_user_idx").on(table.userId),
    index("sessions_expires_idx").on(table.expiresAt),
  ],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    nextPath: text("next_path").notNull().default("/dsa"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("auth_tokens_email_created_idx").on(table.email, table.createdAt)],
);

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type AuthTokenRow = typeof authTokens.$inferSelect;

// ---------------------------------------------------------------------------
// MCP Hosted Auth Tables
// ---------------------------------------------------------------------------

/** OAuth clients registered through dynamic client registration. */
export const mcpClients = pgTable("mcp_clients", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Short-lived, single-use authorization codes. `id` is sha256(code). */
export const mcpAuthorizationCodes = pgTable(
  "mcp_authorization_codes",
  {
    id: text("id").primaryKey(),
    clientId: text("client_id")
      .notNull()
      .references(() => mcpClients.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    redirectUri: text("redirect_uri").notNull(),
    codeChallenge: text("code_challenge").notNull(),
    scopes: text("scopes").notNull(),
    resource: text("resource"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("mcp_auth_codes_client_idx").on(table.clientId),
    index("mcp_auth_codes_expires_idx").on(table.expiresAt),
  ],
);

/** Access, refresh, and personal access tokens. `id` is sha256(raw token). */
export const mcpTokens = pgTable(
  "mcp_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientId: text("client_id").references(() => mcpClients.id, { onDelete: "cascade" }),
    label: text("label"),
    kind: text("kind").notNull().default("access"),
    scopes: text("scopes").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    rotatedFrom: text("rotated_from"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("mcp_tokens_user_idx").on(table.userId),
    index("mcp_tokens_expires_idx").on(table.expiresAt),
  ],
);

/** Fire-and-forget record of hosted MCP tool calls. */
export const mcpAuditLog = pgTable(
  "mcp_audit_log",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    clientId: text("client_id"),
    tool: text("tool").notNull(),
    ok: boolean("ok").notNull().default(true),
    durationMs: integer("duration_ms").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("mcp_audit_log_user_time_idx").on(table.userId, table.createdAt)],
);

export type McpClientRow = typeof mcpClients.$inferSelect;
export type McpAuthorizationCodeRow = typeof mcpAuthorizationCodes.$inferSelect;
export type McpTokenRow = typeof mcpTokens.$inferSelect;
