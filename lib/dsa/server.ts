import "server-only";

import { getSession, requireOwnerId } from "@/lib/auth/session";
import { createDSABackupFile } from "@/lib/dsa/backup";
import { createEmptyDSASnapshot } from "@/lib/dsa/local-store";
import {
  applyProblemAttemptToSnapshot,
  completeDSAMockInterview as completeDSAMockInterviewService,
  createDSAMockInterview as createDSAMockInterviewService,
  getDSASnapshotForOwner,
  importDSABackup as importDSABackupService,
  logDSAProblemAttempt as logDSAProblemAttemptService,
  logDSARevisionAttempt as logDSARevisionAttemptService,
  resetDSAProgress as resetDSAProgressService,
  updateDSALessonProgress as updateDSALessonProgressService,
  updateDSAProblemMeta as updateDSAProblemMetaService,
  updateDSAStudyGoals as updateDSAStudyGoalsService,
} from "@/lib/dsa/service";
import type {
  DSABackupFile,
  DSASnapshot,
  MockInterviewResult,
  MockInterviewSession,
  ProblemStatus,
  RevisionOutcome,
  StudyGoalSettings,
} from "@/types/dsa";

export { applyProblemAttemptToSnapshot };

export async function getDSASnapshot(): Promise<DSASnapshot> {
  const session = await getSession();
  if (!session) {
    return createEmptyDSASnapshot();
  }
  return getDSASnapshotForOwner(session.userId);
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
  },
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return logDSAProblemAttemptService(input, resolvedOwnerId);
}

export async function updateDSAProblemMeta(
  problemId: number,
  input: {
    personalNotes?: string;
    codeSnippet?: string;
    bookmarked?: boolean;
    status?: ProblemStatus;
  },
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return updateDSAProblemMetaService(problemId, input, resolvedOwnerId);
}

export async function logDSARevisionAttempt(
  input: {
    problemId: number;
    outcome: RevisionOutcome;
    durationMinutes: number;
    confidenceScore: number;
    notes?: string;
  },
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return logDSARevisionAttemptService(input, resolvedOwnerId);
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
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return updateDSALessonProgressService(lessonId, input, resolvedOwnerId);
}

export async function updateDSAStudyGoals(
  input: Partial<StudyGoalSettings>,
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return updateDSAStudyGoalsService(input, resolvedOwnerId);
}

export async function createDSAMockInterview(
  input: {
    durationMinutes: number;
    problemIds: number[];
    notes?: string;
  },
  ownerId?: string,
): Promise<{ session: MockInterviewSession; snapshot: DSASnapshot }> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return createDSAMockInterviewService(input, resolvedOwnerId);
}

export async function completeDSAMockInterview(
  sessionId: string,
  input: { results: MockInterviewResult[]; notes?: string },
  ownerId?: string,
): Promise<{ session: MockInterviewSession; snapshot: DSASnapshot }> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return completeDSAMockInterviewService(sessionId, input, resolvedOwnerId);
}

export async function exportDSABackup(): Promise<DSABackupFile> {
  const snapshot = await getDSASnapshot();
  return createDSABackupFile(snapshot);
}

export async function importDSABackup(
  backup: DSABackupFile,
  ownerId?: string,
): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return importDSABackupService(backup, resolvedOwnerId);
}

export async function resetDSAProgress(ownerId?: string): Promise<DSASnapshot> {
  const resolvedOwnerId = ownerId ?? (await requireOwnerId());
  return resetDSAProgressService(resolvedOwnerId);
}
