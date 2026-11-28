import { z } from "zod";

/** 5-state mastery progression for each DSA problem. */
export const problemStatusSchema = z.enum([
  "unseen",
  "attempted",
  "solved_with_help",
  "solved_clean",
  "mastered",
]);
export type ProblemStatus = z.infer<typeof problemStatusSchema>;

/** 4-state spaced-repetition recall rating. */
export const revisionOutcomeSchema = z.enum(["again", "hard", "good", "easy"]);
export type RevisionOutcome = z.infer<typeof revisionOutcomeSchema>;

export const isoDateSchema = z.iso.date();
export const isoDateTimeSchema = z.iso.datetime();

export const problemAttemptSchema = z.object({
  id: z.string().min(1),
  problemId: z.number().int().min(1).max(180),
  attemptedAt: isoDateTimeSchema,
  statusAfter: problemStatusSchema,
  durationMinutes: z.number().int().nonnegative(),
  usedHint: z.boolean(),
  passedAllTests: z.boolean(),
  language: z.string().min(1).default("python"),
  complexityNotes: z.string().max(2_000).default(""),
  notes: z.string().max(20_000).default(""),
});
export type ProblemAttempt = z.infer<typeof problemAttemptSchema>;

export const revisionAttemptSchema = z.object({
  id: z.string().min(1),
  problemId: z.number().int().min(1).max(180),
  reviewedAt: isoDateTimeSchema,
  outcome: revisionOutcomeSchema,
  durationMinutes: z.number().int().nonnegative(),
  confidenceScore: z.number().int().min(1).max(5),
  nextReviewAt: isoDateTimeSchema,
  notes: z.string().max(10_000).default(""),
});
export type RevisionAttempt = z.infer<typeof revisionAttemptSchema>;

export const userProblemProgressSchema = z.object({
  problemId: z.number().int().min(1).max(180),
  status: problemStatusSchema,
  firstSolvedAt: isoDateTimeSchema.nullable(),
  lastAttemptedAt: isoDateTimeSchema.nullable(),
  lastReviewedAt: isoDateTimeSchema.nullable(),
  nextReviewAt: isoDateTimeSchema.nullable(),
  easeFactor: z.number().min(1.3).max(4.0).default(2.5),
  intervalDays: z.number().int().nonnegative().default(0),
  repetitionCount: z.number().int().nonnegative().default(0),
  attemptCount: z.number().int().nonnegative().default(0),
  revisionCount: z.number().int().nonnegative().default(0),
  personalNotes: z.string().max(20_000).default(""),
  codeSnippet: z.string().max(50_000).default(""),
  bookmarked: z.boolean().default(false),
});
export type UserProblemProgress = z.infer<typeof userProblemProgressSchema>;

export const lessonProgressSchema = z.object({
  lessonId: z.string().min(1),
  phaseOrder: z.number().int().min(0).max(18),
  completed: z.boolean().default(false),
  completedSections: z.array(z.string().min(1)).default([]),
  lastVisitedAt: isoDateTimeSchema.nullable().default(null),
  completedAt: isoDateTimeSchema.nullable().default(null),
  notes: z.string().max(20_000).default(""),
});
export type LessonProgress = z.infer<typeof lessonProgressSchema>;

export const dailyActivityEntrySchema = z.object({
  date: isoDateSchema,
  problemsSolved: z.number().int().nonnegative().default(0),
  problemsAttempted: z.number().int().nonnegative().default(0),
  revisionsCompleted: z.number().int().nonnegative().default(0),
  lessonsCompleted: z.number().int().nonnegative().default(0),
  minutesStudied: z.number().int().nonnegative().default(0),
});
export type DailyActivityEntry = z.infer<typeof dailyActivityEntrySchema>;

export const studyGoalSettingsSchema = z.object({
  dailyProblemTarget: z.number().int().min(1).max(20).default(2),
  weeklyProblemTarget: z.number().int().min(1).max(100).default(10),
  dailyMinutesTarget: z.number().int().min(15).max(480).default(60),
  targetDate: isoDateSchema.nullable().default(null),
  interviewFocus: z
    .enum(["general", "faang", "startup", "competitive"])
    .default("general"),
  preferredLanguage: z
    .enum(["python", "typescript", "cpp", "java", "go"])
    .default("python"),
});
export type StudyGoalSettings = z.infer<typeof studyGoalSettingsSchema>;

export const sandboxLanguageSchema = z.enum([
  "python",
  "javascript",
  "typescript",
  "java",
  "cpp",
]);
export type SandboxLanguage = z.infer<typeof sandboxLanguageSchema>;

export const mockInterviewResultSchema = z.object({
  problemId: z.number().int().min(1).max(180),
  solved: z.boolean(),
  timeSpentMinutes: z.number().int().nonnegative(),
  usedHint: z.boolean(),
  codeQualityScore: z.number().int().min(1).max(5).nullable().default(null),
  communicationScore: z.number().int().min(1).max(5).nullable().default(null),
  submittedCode: z.string().max(100_000).default(""),
  language: sandboxLanguageSchema.default("python").optional(),
  testsPassed: z.number().int().nonnegative().default(0),
  testsTotal: z.number().int().nonnegative().default(0),
  runtimeMs: z.number().nonnegative().nullable().default(null),
  timedOut: z.boolean().default(false),
  sandboxVerified: z.boolean().default(false),
});
export type MockInterviewResult = z.infer<typeof mockInterviewResultSchema>;

export const sandboxExecuteModeSchema = z.enum(["run", "submit"]);
export type SandboxExecuteMode = z.infer<typeof sandboxExecuteModeSchema>;

export const sandboxExecuteRequestSchema = z.object({
  sessionId: z.string().min(1),
  problemId: z.number().int().min(1).max(180),
  code: z.string().min(1).max(100_000),
  mode: sandboxExecuteModeSchema,
  language: sandboxLanguageSchema.default("python"),
});
export type SandboxExecuteRequest = z.infer<typeof sandboxExecuteRequestSchema>;

export const sandboxTestCaseResultSchema = z.object({
  name: z.string().min(1),
  passed: z.boolean(),
  expected: z.string(),
  actual: z.string(),
  error: z.string().nullable().default(null),
});
export type SandboxTestCaseResult = z.infer<typeof sandboxTestCaseResultSchema>;

export const sandboxExecuteResponseSchema = z.object({
  passedAll: z.boolean(),
  passedCount: z.number().int().nonnegative(),
  totalCount: z.number().int().nonnegative(),
  runtimeMs: z.number().nonnegative().nullable(),
  timedOut: z.boolean(),
  stdout: z.string(),
  stderr: z.string(),
  testResults: z.array(sandboxTestCaseResultSchema),
});
export type SandboxExecuteResponse = z.infer<typeof sandboxExecuteResponseSchema>;

export const mockInterviewSessionSchema = z.object({
  id: z.string().min(1),
  startedAt: isoDateTimeSchema,
  completedAt: isoDateTimeSchema.nullable().default(null),
  durationMinutes: z.number().int().positive(),
  problemIds: z.array(z.number().int().min(1).max(180)).min(1),
  results: z.array(mockInterviewResultSchema).default([]),
  overallScore: z.number().min(0).max(100).nullable().default(null),
  notes: z.string().max(20_000).default(""),
});
export type MockInterviewSession = z.infer<typeof mockInterviewSessionSchema>;

export const dsaSnapshotSchema = z.object({
  problems: z.record(z.string(), userProblemProgressSchema),
  problemAttempts: z.array(problemAttemptSchema),
  revisionAttempts: z.array(revisionAttemptSchema),
  lessons: z.record(z.string(), lessonProgressSchema),
  dailyActivity: z.record(z.string(), dailyActivityEntrySchema),
  settings: studyGoalSettingsSchema,
  mockInterviews: z.array(mockInterviewSessionSchema),
  updatedAt: isoDateTimeSchema,
});
export type DSASnapshot = z.infer<typeof dsaSnapshotSchema>;

export const dsaBackupFileSchema = z.object({
  format: z.literal("dsa-tracker-backup"),
  version: z.literal(1),
  exportedAt: isoDateTimeSchema,
  data: dsaSnapshotSchema,
});
export type DSABackupFile = z.infer<typeof dsaBackupFileSchema>;
