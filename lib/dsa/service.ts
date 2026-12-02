import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";

import { getDSALessonById, getDSAProblemById } from "@/content/dsa";
import { db, isDatabaseConfigured, isDatabaseUnavailableError } from "@/db";
import {
  dsaDailyActivity,
  dsaLessonProgress,
  dsaMockInterviews,
  dsaProblemAttempts,
  dsaRevisionAttempts,
  dsaStudyGoals,
  dsaUserProblemProgress,
} from "@/db/schema";
import { createDSABackupFile } from "@/lib/dsa/backup";
import {
  createEmptyDSASnapshot,
  readLocalDSASnapshotForUser,
  updateLocalDSASnapshotForUser,
  writeLocalDSASnapshotForUser,
} from "@/lib/dsa/local-store";
import {
  evaluateMockInterviewSession,
  normalizeMockInterviewResult,
} from "@/lib/dsa/mock-interview";
import {
  getProblemProgress,
  isProblemSolved,
  localDayKey,
  recordLessonVisit,
  upsertDailyActivity,
} from "@/lib/dsa/progress";
import { applyRevisionAttempt } from "@/lib/dsa/revision";
import { RoadmapError } from "@/lib/errors";
import {
  studyGoalSettingsSchema,
  type DSABackupFile,
  type DSASnapshot,
  type LessonProgress,
  type MockInterviewResult,
  type MockInterviewSession,
  type ProblemAttempt,
  type ProblemStatus,
  type RevisionOutcome,
  type StudyGoalSettings,
  type UserProblemProgress,
} from "@/types/dsa";

export const DEFAULT_DSA_OWNER_ID = "guest-local";

export interface DSAServiceOptions {
  ownerId?: string;
  now?: Date;
  expectedUpdatedAt?: string;
}

export function resolveDSAOwnerId(ownerId?: string): string {
  const explicit = ownerId?.trim();
  if (explicit) return explicit;
  const fromEnv = process.env.DSA_OWNER_ID?.trim();
  if (fromEnv) return fromEnv;
  return DEFAULT_DSA_OWNER_ID;
}

type DbExecutor = Pick<typeof db, "select" | "insert" | "delete" | "execute">;

async function withDSADualMode<T>(
  dbFn: () => Promise<T>,
  localFn: () => Promise<T>,
): Promise<T> {
  if (!isDatabaseConfigured()) {
    return localFn();
  }
  try {
    return await dbFn();
  } catch (error) {
    if (isDatabaseUnavailableError(error)) {
      return localFn();
    }
    throw error;
  }
}

async function getDSASnapshotFromDb(
  ownerId: string,
  executor: DbExecutor = db,
): Promise<DSASnapshot> {
  const [
    problemRows,
    attemptRows,
    revisionRows,
    lessonRows,
    dailyRows,
    goalRows,
    mockRows,
  ] = await Promise.all([
    executor
      .select()
      .from(dsaUserProblemProgress)
      .where(eq(dsaUserProblemProgress.ownerId, ownerId)),
    executor
      .select()
      .from(dsaProblemAttempts)
      .where(eq(dsaProblemAttempts.ownerId, ownerId))
      .orderBy(desc(dsaProblemAttempts.attemptedAt)),
    executor
      .select()
      .from(dsaRevisionAttempts)
      .where(eq(dsaRevisionAttempts.ownerId, ownerId))
      .orderBy(desc(dsaRevisionAttempts.reviewedAt)),
    executor
      .select()
      .from(dsaLessonProgress)
      .where(eq(dsaLessonProgress.ownerId, ownerId)),
    executor.select().from(dsaDailyActivity).where(eq(dsaDailyActivity.ownerId, ownerId)),
    executor.select().from(dsaStudyGoals).where(eq(dsaStudyGoals.ownerId, ownerId)),
    executor
      .select()
      .from(dsaMockInterviews)
      .where(eq(dsaMockInterviews.ownerId, ownerId))
      .orderBy(desc(dsaMockInterviews.startedAt)),
  ]);

  const problems: Record<string, UserProblemProgress> = {};
  for (const row of problemRows) {
    problems[String(row.problemId)] = {
      problemId: row.problemId,
      status: row.status,
      firstSolvedAt: row.firstSolvedAt?.toISOString() ?? null,
      lastAttemptedAt: row.lastAttemptedAt?.toISOString() ?? null,
      lastReviewedAt: row.lastReviewedAt?.toISOString() ?? null,
      nextReviewAt: row.nextReviewAt?.toISOString() ?? null,
      easeFactor: row.easeFactor,
      intervalDays: row.intervalDays,
      repetitionCount: row.repetitionCount,
      attemptCount: row.attemptCount,
      revisionCount: row.revisionCount,
      personalNotes: row.personalNotes,
      codeSnippet: row.codeSnippet,
      bookmarked: row.bookmarked,
    };
  }

  const lessons: Record<string, LessonProgress> = {};
  for (const row of lessonRows) {
    lessons[row.lessonId] = {
      lessonId: row.lessonId,
      phaseOrder: row.phaseOrder,
      completed: row.completed,
      completedSections: row.completedSections,
      lastVisitedAt: row.lastVisitedAt?.toISOString() ?? null,
      completedAt: row.completedAt?.toISOString() ?? null,
      notes: row.notes,
    };
  }

  const dailyActivity: DSASnapshot["dailyActivity"] = {};
  for (const row of dailyRows) {
    dailyActivity[row.date] = {
      date: row.date,
      problemsSolved: row.problemsSolved,
      problemsAttempted: row.problemsAttempted,
      revisionsCompleted: row.revisionsCompleted,
      lessonsCompleted: row.lessonsCompleted,
      minutesStudied: row.minutesStudied,
    };
  }

  const goalRow = goalRows[0];
  const settings = studyGoalSettingsSchema.parse(
    goalRow
      ? {
          dailyProblemTarget: goalRow.dailyProblemTarget,
          weeklyProblemTarget: goalRow.weeklyProblemTarget,
          dailyMinutesTarget: goalRow.dailyMinutesTarget,
          targetDate: goalRow.targetDate ?? null,
          interviewFocus: goalRow.interviewFocus,
          preferredLanguage: goalRow.preferredLanguage,
        }
      : {},
  );

  return {
    problems,
    problemAttempts: attemptRows.map((r) => ({
      id: r.id,
      problemId: r.problemId,
      attemptedAt: r.attemptedAt.toISOString(),
      statusAfter: r.statusAfter,
      durationMinutes: r.durationMinutes,
      usedHint: r.usedHint,
      passedAllTests: r.passedAllTests,
      language: r.language,
      complexityNotes: r.complexityNotes,
      notes: r.notes,
    })),
    revisionAttempts: revisionRows.map((r) => ({
      id: r.id,
      problemId: r.problemId,
      reviewedAt: r.reviewedAt.toISOString(),
      outcome: r.outcome,
      durationMinutes: r.durationMinutes,
      confidenceScore: r.confidenceScore,
      nextReviewAt: r.nextReviewAt.toISOString(),
      notes: r.notes,
    })),
    lessons,
    dailyActivity,
    settings,
    mockInterviews: mockRows.map((r) => ({
      id: r.id,
      startedAt: r.startedAt.toISOString(),
      completedAt: r.completedAt?.toISOString() ?? null,
      durationMinutes: r.durationMinutes,
      problemIds: r.problemIds,
      results: r.results,
      overallScore: r.overallScore ?? null,
      notes: r.notes,
    })),
    updatedAt: new Date().toISOString(),
  };
}

function buildSandboxMetadata(
  results: MockInterviewResult[],
): Record<string, unknown> | null {
  const verified = results.filter((r) => r.sandboxVerified);
  if (verified.length === 0) return null;
  return {
    verifiedCount: verified.length,
    totalTestsPassed: verified.reduce((acc, r) => acc + r.testsPassed, 0),
    totalTests: verified.reduce((acc, r) => acc + r.testsTotal, 0),
    anyTimedOut: verified.some((r) => r.timedOut),
  };
}

async function writeDSASnapshotInTx(
  tx: DbExecutor,
  snapshot: DSASnapshot,
  ownerId: string,
): Promise<DSASnapshot> {
  await Promise.all([
    tx.delete(dsaUserProblemProgress).where(eq(dsaUserProblemProgress.ownerId, ownerId)),
    tx.delete(dsaProblemAttempts).where(eq(dsaProblemAttempts.ownerId, ownerId)),
    tx.delete(dsaRevisionAttempts).where(eq(dsaRevisionAttempts.ownerId, ownerId)),
    tx.delete(dsaLessonProgress).where(eq(dsaLessonProgress.ownerId, ownerId)),
    tx.delete(dsaDailyActivity).where(eq(dsaDailyActivity.ownerId, ownerId)),
    tx.delete(dsaStudyGoals).where(eq(dsaStudyGoals.ownerId, ownerId)),
    tx.delete(dsaMockInterviews).where(eq(dsaMockInterviews.ownerId, ownerId)),
  ]);

  const problemValues = Object.values(snapshot.problems).map((p) => ({
    ownerId,
    problemId: p.problemId,
    status: p.status,
    firstSolvedAt: p.firstSolvedAt ? new Date(p.firstSolvedAt) : null,
    lastAttemptedAt: p.lastAttemptedAt ? new Date(p.lastAttemptedAt) : null,
    lastReviewedAt: p.lastReviewedAt ? new Date(p.lastReviewedAt) : null,
    nextReviewAt: p.nextReviewAt ? new Date(p.nextReviewAt) : null,
    easeFactor: p.easeFactor,
    intervalDays: p.intervalDays,
    repetitionCount: p.repetitionCount,
    attemptCount: p.attemptCount,
    revisionCount: p.revisionCount,
    personalNotes: p.personalNotes,
    codeSnippet: p.codeSnippet,
    bookmarked: p.bookmarked,
    updatedAt: new Date(),
  }));
  if (problemValues.length > 0) {
    await tx.insert(dsaUserProblemProgress).values(problemValues);
  }

  if (snapshot.problemAttempts.length > 0) {
    await tx.insert(dsaProblemAttempts).values(
      snapshot.problemAttempts.map((a) => ({
        id: a.id,
        ownerId,
        problemId: a.problemId,
        attemptedAt: new Date(a.attemptedAt),
        statusAfter: a.statusAfter,
        durationMinutes: a.durationMinutes,
        usedHint: a.usedHint,
        passedAllTests: a.passedAllTests,
        language: a.language,
        complexityNotes: a.complexityNotes,
        notes: a.notes,
      })),
    );
  }

  if (snapshot.revisionAttempts.length > 0) {
    await tx.insert(dsaRevisionAttempts).values(
      snapshot.revisionAttempts.map((r) => ({
        id: r.id,
        ownerId,
        problemId: r.problemId,
        reviewedAt: new Date(r.reviewedAt),
        outcome: r.outcome,
        durationMinutes: r.durationMinutes,
        confidenceScore: r.confidenceScore,
        nextReviewAt: new Date(r.nextReviewAt),
        notes: r.notes,
      })),
    );
  }

  const lessonValues = Object.values(snapshot.lessons).map((l) => ({
    ownerId,
    lessonId: l.lessonId,
    phaseOrder: l.phaseOrder,
    completed: l.completed,
    completedSections: l.completedSections,
    lastVisitedAt: l.lastVisitedAt ? new Date(l.lastVisitedAt) : null,
    completedAt: l.completedAt ? new Date(l.completedAt) : null,
    notes: l.notes,
    updatedAt: new Date(),
  }));
  if (lessonValues.length > 0) {
    await tx.insert(dsaLessonProgress).values(lessonValues);
  }

  const dailyValues = Object.values(snapshot.dailyActivity).map((d) => ({
    ownerId,
    date: d.date,
    problemsSolved: d.problemsSolved,
    problemsAttempted: d.problemsAttempted,
    revisionsCompleted: d.revisionsCompleted,
    lessonsCompleted: d.lessonsCompleted,
    minutesStudied: d.minutesStudied,
  }));
  if (dailyValues.length > 0) {
    await tx.insert(dsaDailyActivity).values(dailyValues);
  }

  await tx.insert(dsaStudyGoals).values({
    ownerId,
    dailyProblemTarget: snapshot.settings.dailyProblemTarget,
    weeklyProblemTarget: snapshot.settings.weeklyProblemTarget,
    dailyMinutesTarget: snapshot.settings.dailyMinutesTarget,
    targetDate: snapshot.settings.targetDate,
    interviewFocus: snapshot.settings.interviewFocus,
    preferredLanguage: snapshot.settings.preferredLanguage,
    updatedAt: new Date(),
  });

  if (snapshot.mockInterviews.length > 0) {
    await tx.insert(dsaMockInterviews).values(
      snapshot.mockInterviews.map((m) => ({
        id: m.id,
        ownerId,
        startedAt: new Date(m.startedAt),
        completedAt: m.completedAt ? new Date(m.completedAt) : null,
        durationMinutes: m.durationMinutes,
        problemIds: m.problemIds,
        results: m.results,
        overallScore: m.overallScore,
        notes: m.notes,
        sandboxMetadata: buildSandboxMetadata(m.results),
      })),
    );
  }

  return getDSASnapshotFromDb(ownerId, tx);
}

async function replaceDSASnapshotInDb(
  snapshot: DSASnapshot,
  ownerId: string,
): Promise<DSASnapshot> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${ownerId}))`);
    return writeDSASnapshotInTx(tx, snapshot, ownerId);
  });
}

function assertValidProblemId(problemId: number) {
  if (!Number.isInteger(problemId) || !getDSAProblemById(problemId)) {
    throw new RoadmapError(
      "Problem ID must be between 1 and 180.",
      400,
      "INVALID_PROBLEM_ID",
    );
  }
}

function assertValidLessonId(lessonId: string) {
  if (!getDSALessonById(lessonId)) {
    throw new RoadmapError("Lesson not found.", 404, "NOT_FOUND");
  }
}

export function applyProblemAttemptToSnapshot(
  current: DSASnapshot,
  input: {
    problemId: number;
    passedAllTests: boolean;
    usedHint: boolean;
    durationMinutes: number;
    language?: string;
    complexityNotes?: string;
    notes?: string;
    now?: Date;
  },
): DSASnapshot {
  assertValidProblemId(input.problemId);
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const prev = getProblemProgress(current, input.problemId);
  const wasSolved = isProblemSolved(prev.status);

  let nextStatus: ProblemStatus;
  if (!input.passedAllTests) {
    nextStatus = wasSolved ? prev.status : "attempted";
  } else if (input.usedHint) {
    nextStatus =
      prev.status === "solved_clean" || prev.status === "mastered"
        ? prev.status
        : "solved_with_help";
  } else {
    nextStatus = prev.status === "mastered" ? "mastered" : "solved_clean";
  }

  const isNewlySolved = !wasSolved && isProblemSolved(nextStatus);
  const firstSolvedAt = prev.firstSolvedAt ?? (isNewlySolved ? nowIso : null);
  const nextReviewAt =
    prev.nextReviewAt ??
    (isProblemSolved(nextStatus)
      ? new Date(now.getTime() + 86_400_000).toISOString()
      : null);

  const attempt: ProblemAttempt = {
    id: randomUUID(),
    problemId: input.problemId,
    attemptedAt: nowIso,
    statusAfter: nextStatus,
    durationMinutes: Math.max(0, input.durationMinutes),
    usedHint: input.usedHint,
    passedAllTests: input.passedAllTests,
    language: input.language ?? current.settings.preferredLanguage,
    complexityNotes: input.complexityNotes ?? "",
    notes: input.notes ?? "",
  };

  const dailyActivity = upsertDailyActivity(current.dailyActivity, localDayKey(now), {
    problemsAttempted: 1,
    problemsSolved: isNewlySolved ? 1 : 0,
    minutesStudied: Math.max(0, input.durationMinutes),
  });

  return {
    ...current,
    problems: {
      ...current.problems,
      [String(input.problemId)]: {
        ...prev,
        status: nextStatus,
        firstSolvedAt,
        lastAttemptedAt: nowIso,
        nextReviewAt,
        intervalDays:
          prev.intervalDays === 0 && isProblemSolved(nextStatus) ? 1 : prev.intervalDays,
        attemptCount: prev.attemptCount + 1,
      },
    },
    problemAttempts: [attempt, ...current.problemAttempts],
    dailyActivity,
    updatedAt: nowIso,
  };
}

export async function getDSASnapshotForOwner(ownerId?: string): Promise<DSASnapshot> {
  const resolvedOwnerId = resolveDSAOwnerId(ownerId);
  return withDSADualMode(
    () => getDSASnapshotFromDb(resolvedOwnerId),
    () => readLocalDSASnapshotForUser(resolvedOwnerId),
  );
}

async function mutateDSA(
  updater: (current: DSASnapshot) => DSASnapshot,
  opts?: DSAServiceOptions,
): Promise<DSASnapshot> {
  const resolvedOwnerId = resolveDSAOwnerId(opts?.ownerId);
  return withDSADualMode(
    async () =>
      db.transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${resolvedOwnerId}))`);
        const current = await getDSASnapshotFromDb(resolvedOwnerId, tx);
        const next = updater(current);
        return writeDSASnapshotInTx(tx, next, resolvedOwnerId);
      }),
    () =>
      updateLocalDSASnapshotForUser(resolvedOwnerId, updater, {
        expectedUpdatedAt: opts?.expectedUpdatedAt,
        now: opts?.now,
      }),
  );
}

export async function logDSAProblemAttempt(
  input: {
    problemId: number;
    passedAllTests: boolean;
    usedHint: boolean;
    durationMinutes: number;
    language?: string;
    complexityNotes?: string;
    notes?: string;
    now?: Date;
  },
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<DSASnapshot> {
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = input.now ?? opts?.now ?? new Date();
  return mutateDSA(
    (current) => applyProblemAttemptToSnapshot(current, { ...input, now }),
    { ...opts, now },
  );
}

export async function updateDSAProblemMeta(
  problemId: number,
  input: {
    personalNotes?: string;
    codeSnippet?: string;
    bookmarked?: boolean;
    status?: ProblemStatus;
    nextReviewAt?: string | null;
  },
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<DSASnapshot> {
  assertValidProblemId(problemId);
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = opts?.now ?? new Date();
  return mutateDSA(
    (current) => {
      const nowIso = now.toISOString();
      const prev = getProblemProgress(current, problemId);
      const nextStatus = input.status ?? prev.status;
      const wasSolved = isProblemSolved(prev.status);
      const isNewlySolved = !wasSolved && isProblemSolved(nextStatus);

      const dailyActivity = isNewlySolved
        ? upsertDailyActivity(current.dailyActivity, localDayKey(now), {
            problemsSolved: 1,
          })
        : current.dailyActivity;

      return {
        ...current,
        problems: {
          ...current.problems,
          [String(problemId)]: {
            ...prev,
            status: nextStatus,
            firstSolvedAt: prev.firstSolvedAt ?? (isNewlySolved ? nowIso : null),
            personalNotes: input.personalNotes ?? prev.personalNotes,
            codeSnippet: input.codeSnippet ?? prev.codeSnippet,
            bookmarked: input.bookmarked ?? prev.bookmarked,
            nextReviewAt:
              input.nextReviewAt !== undefined ? input.nextReviewAt : prev.nextReviewAt,
          },
        },
        dailyActivity,
        updatedAt: nowIso,
      };
    },
    { ...opts, now },
  );
}

export async function logDSARevisionAttempt(
  input: {
    problemId: number;
    outcome: RevisionOutcome;
    durationMinutes: number;
    confidenceScore: number;
    notes?: string;
    now?: Date;
  },
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<DSASnapshot> {
  assertValidProblemId(input.problemId);
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = input.now ?? opts?.now ?? new Date();
  return mutateDSA(
    (current) =>
      applyRevisionAttempt(current, {
        id: randomUUID(),
        problemId: input.problemId,
        outcome: input.outcome,
        durationMinutes: input.durationMinutes,
        confidenceScore: input.confidenceScore,
        notes: input.notes,
        now,
      }),
    { ...opts, now },
  );
}

export async function updateDSALessonProgress(
  lessonId: string,
  input: {
    phaseOrder: number;
    action: "visit" | "toggle_section" | "set_completed" | "update_notes";
    sectionId?: string;
    completed?: boolean;
    notes?: string;
  },
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<DSASnapshot> {
  assertValidLessonId(lessonId);
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = opts?.now ?? new Date();
  return mutateDSA(
    (current) => {
      const nowIso = now.toISOString();
      if (input.action === "visit") {
        return recordLessonVisit(current, lessonId, input.phaseOrder, now);
      }

      const existing: LessonProgress = current.lessons[lessonId] ?? {
        lessonId,
        phaseOrder: input.phaseOrder,
        completed: false,
        completedSections: [],
        lastVisitedAt: nowIso,
        completedAt: null,
        notes: "",
      };

      let nextLesson = { ...existing, lastVisitedAt: existing.lastVisitedAt ?? nowIso };
      let dailyActivity = current.dailyActivity;

      if (input.action === "toggle_section" && input.sectionId) {
        const has = existing.completedSections.includes(input.sectionId);
        nextLesson = {
          ...nextLesson,
          completedSections: has
            ? existing.completedSections.filter((s) => s !== input.sectionId)
            : [...existing.completedSections, input.sectionId],
        };
      } else if (input.action === "set_completed") {
        const nextCompleted = input.completed ?? !existing.completed;
        const newlyCompleted = !existing.completed && nextCompleted;
        nextLesson = {
          ...nextLesson,
          completed: nextCompleted,
          completedAt: nextCompleted ? (existing.completedAt ?? nowIso) : null,
        };
        if (newlyCompleted) {
          dailyActivity = upsertDailyActivity(dailyActivity, localDayKey(now), {
            lessonsCompleted: 1,
          });
        }
      } else if (input.action === "update_notes") {
        nextLesson = {
          ...nextLesson,
          notes: input.notes ?? existing.notes,
        };
      }

      return {
        ...current,
        lessons: {
          ...current.lessons,
          [lessonId]: nextLesson,
        },
        dailyActivity,
        updatedAt: nowIso,
      };
    },
    { ...opts, now },
  );
}

export async function updateDSAStudyGoals(
  input: Partial<StudyGoalSettings>,
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<DSASnapshot> {
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = opts?.now ?? new Date();
  return mutateDSA(
    (current) => ({
      ...current,
      settings: studyGoalSettingsSchema.parse({
        ...current.settings,
        ...input,
      }),
      updatedAt: now.toISOString(),
    }),
    { ...opts, now },
  );
}

export async function createDSAMockInterview(
  input: {
    durationMinutes: number;
    problemIds: number[];
    notes?: string;
  },
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<{ session: MockInterviewSession; snapshot: DSASnapshot }> {
  for (const problemId of input.problemIds) {
    assertValidProblemId(problemId);
  }
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = opts?.now ?? new Date();
  const session: MockInterviewSession = {
    id: randomUUID(),
    startedAt: now.toISOString(),
    completedAt: null,
    durationMinutes: input.durationMinutes,
    problemIds: input.problemIds,
    results: [],
    overallScore: null,
    notes: input.notes ?? "",
  };

  const snapshot = await mutateDSA(
    (current) => ({
      ...current,
      mockInterviews: [session, ...current.mockInterviews],
      updatedAt: now.toISOString(),
    }),
    { ...opts, now },
  );

  return { session, snapshot };
}

export async function completeDSAMockInterview(
  sessionId: string,
  input: { results: MockInterviewResult[]; notes?: string },
  ownerIdOrOpts?: string | DSAServiceOptions,
): Promise<{ session: MockInterviewSession; snapshot: DSASnapshot }> {
  const opts =
    typeof ownerIdOrOpts === "string" ? { ownerId: ownerIdOrOpts } : ownerIdOrOpts;
  const now = opts?.now ?? new Date();
  let updatedSession: MockInterviewSession | null = null;
  const normalizedResults = input.results.map((r) => ({
    ...normalizeMockInterviewResult(r),
    language: r.language ?? "python",
  }));
  const snapshot = await mutateDSA(
    (current) => {
      const idx = current.mockInterviews.findIndex((m) => m.id === sessionId);
      if (idx === -1) {
        throw new RoadmapError("Mock interview session not found.", 404, "NOT_FOUND");
      }
      const existing = current.mockInterviews[idx]!;
      const evaluation = evaluateMockInterviewSession({
        durationMinutes: existing.durationMinutes,
        problemIds: existing.problemIds,
        results: normalizedResults,
      });
      updatedSession = {
        ...existing,
        completedAt: now.toISOString(),
        results: normalizedResults,
        overallScore: evaluation.overallScore,
        notes: input.notes ?? existing.notes,
      };
      const nextList = [...current.mockInterviews];
      nextList[idx] = updatedSession;
      return {
        ...current,
        mockInterviews: nextList,
        updatedAt: now.toISOString(),
      };
    },
    { ...opts, now },
  );

  if (!updatedSession) {
    throw new RoadmapError("Mock interview session not found.", 404, "NOT_FOUND");
  }
  return { session: updatedSession, snapshot };
}

export async function exportDSABackupForOwner(
  ownerId?: string,
  now = new Date(),
): Promise<DSABackupFile> {
  const snapshot = await getDSASnapshotForOwner(ownerId);
  return createDSABackupFile(snapshot, now);
}

export async function importDSABackup(
  backup: DSABackupFile,
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = resolveDSAOwnerId(ownerId);
  return withDSADualMode(
    () => replaceDSASnapshotInDb(backup.data, resolvedOwnerId),
    () => writeLocalDSASnapshotForUser(resolvedOwnerId, backup.data),
  );
}

export async function resetDSAProgress(
  ownerId?: string,
  now = new Date(),
): Promise<DSASnapshot> {
  const resolvedOwnerId = resolveDSAOwnerId(ownerId);
  const empty = createEmptyDSASnapshot(now);
  return withDSADualMode(
    () => replaceDSASnapshotInDb(empty, resolvedOwnerId),
    () => writeLocalDSASnapshotForUser(resolvedOwnerId, empty),
  );
}
