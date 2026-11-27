import type { DSAProblem } from "@/content/dsa/schema";
import { localDayKey, startOfLocalDay, upsertDailyActivity } from "@/lib/dsa/progress";
import type {
  DSASnapshot,
  RevisionAttempt,
  RevisionOutcome,
  UserProblemProgress,
} from "@/types/dsa";

export const DEFAULT_REVISION_INTERVALS = [1, 3, 7, 14, 30] as const;

export type RevisionBucket = "overdue" | "due" | "upcoming" | "completed";

export type RevisionQueueItem = {
  problem: DSAProblem;
  progress: UserProblemProgress;
  bucket: RevisionBucket;
  daysOverdue: number;
};

export type RevisionQueueSummary = {
  overdue: RevisionQueueItem[];
  due: RevisionQueueItem[];
  upcoming: RevisionQueueItem[];
  completed: RevisionQueueItem[];
  totalPending: number;
};

export type RevisionScheduleInput = {
  currentIntervalDays: number;
  repetitionCount: number;
  easeFactor: number;
  outcome: RevisionOutcome;
  now?: Date;
  intervals?: ReadonlyArray<number>;
};

export type RevisionScheduleResult = {
  intervalDays: number;
  repetitionCount: number;
  easeFactor: number;
  nextReviewAt: string;
};

const DAY_MS = 86_400_000;

function clampEaseFactor(ef: number): number {
  return Math.round(Math.max(1.3, Math.min(4.0, ef)) * 100) / 100;
}

export function computeNextRevisionSchedule(
  input: RevisionScheduleInput,
): RevisionScheduleResult {
  const now = input.now ?? new Date();
  const intervals =
    input.intervals && input.intervals.length > 0
      ? input.intervals
      : DEFAULT_REVISION_INTERVALS;
  const firstInterval = Math.max(1, intervals[0] ?? 1);

  let intervalDays: number;
  let repetitionCount: number;
  let easeFactor = input.easeFactor;

  switch (input.outcome) {
    case "again": {
      repetitionCount = 0;
      intervalDays = firstInterval;
      easeFactor = clampEaseFactor(easeFactor - 0.2);
      break;
    }
    case "hard": {
      repetitionCount = Math.max(1, input.repetitionCount);
      const base = input.currentIntervalDays > 0 ? input.currentIntervalDays : firstInterval;
      intervalDays = Math.max(firstInterval, Math.round(base * 1.2));
      easeFactor = clampEaseFactor(easeFactor - 0.15);
      break;
    }
    case "good": {
      repetitionCount = input.repetitionCount + 1;
      const idx = repetitionCount - 1;
      if (idx < intervals.length) {
        intervalDays = Math.max(1, intervals[idx] ?? firstInterval);
      } else {
        const prev = input.currentIntervalDays > 0 ? input.currentIntervalDays : intervals[intervals.length - 1] ?? 30;
        intervalDays = Math.max(prev + 1, Math.round(prev * easeFactor));
      }
      easeFactor = clampEaseFactor(easeFactor);
      break;
    }
    case "easy": {
      repetitionCount = input.repetitionCount + 2;
      const idx = repetitionCount - 1;
      if (idx < intervals.length) {
        intervalDays = Math.max(1, intervals[idx] ?? firstInterval);
      } else {
        const prev = input.currentIntervalDays > 0 ? input.currentIntervalDays : intervals[intervals.length - 1] ?? 30;
        intervalDays = Math.max(prev + 2, Math.round(prev * easeFactor * 1.3));
      }
      easeFactor = clampEaseFactor(easeFactor + 0.15);
      break;
    }
  }

  const nextDate = new Date(now.getTime() + intervalDays * DAY_MS);

  return {
    intervalDays,
    repetitionCount,
    easeFactor,
    nextReviewAt: nextDate.toISOString(),
  };
}

export function classifyRevisionBucket(
  progress: UserProblemProgress,
  now = new Date(),
): { bucket: RevisionBucket; daysOverdue: number } | null {
  if (!progress.nextReviewAt) {
    if (progress.revisionCount > 0) {
      return { bucket: "completed", daysOverdue: 0 };
    }
    return null;
  }

  const todayStart = startOfLocalDay(now).getTime();
  const reviewDayStart = startOfLocalDay(new Date(progress.nextReviewAt)).getTime();
  const diffDays = Math.round((todayStart - reviewDayStart) / DAY_MS);

  if (diffDays > 0) {
    return { bucket: "overdue", daysOverdue: diffDays };
  }
  if (diffDays === 0) {
    return { bucket: "due", daysOverdue: 0 };
  }
  return { bucket: "upcoming", daysOverdue: 0 };
}

export function buildRevisionQueue(
  problems: ReadonlyArray<DSAProblem>,
  snapshot: DSASnapshot,
  now = new Date(),
): RevisionQueueSummary {
  const problemById = new Map(problems.map((p) => [p.id, p]));
  const overdue: RevisionQueueItem[] = [];
  const due: RevisionQueueItem[] = [];
  const upcoming: RevisionQueueItem[] = [];
  const completed: RevisionQueueItem[] = [];

  for (const progress of Object.values(snapshot.problems)) {
    const problem = problemById.get(progress.problemId);
    if (!problem) continue;

    const classification = classifyRevisionBucket(progress, now);
    if (!classification) continue;

    const item: RevisionQueueItem = {
      problem,
      progress,
      bucket: classification.bucket,
      daysOverdue: classification.daysOverdue,
    };

    if (classification.bucket === "overdue") overdue.push(item);
    else if (classification.bucket === "due") due.push(item);
    else if (classification.bucket === "upcoming") upcoming.push(item);
    else completed.push(item);
  }

  const byNextReview = (a: RevisionQueueItem, b: RevisionQueueItem) =>
    (a.progress.nextReviewAt ?? "").localeCompare(b.progress.nextReviewAt ?? "");

  overdue.sort(byNextReview);
  due.sort(byNextReview);
  upcoming.sort(byNextReview);
  completed.sort((a, b) =>
    (b.progress.lastReviewedAt ?? "").localeCompare(a.progress.lastReviewedAt ?? ""),
  );

  return {
    overdue,
    due,
    upcoming,
    completed,
    totalPending: overdue.length + due.length,
  };
}

export function applyRevisionAttempt(
  snapshot: DSASnapshot,
  input: {
    id: string;
    problemId: number;
    outcome: RevisionOutcome;
    durationMinutes: number;
    confidenceScore: number;
    notes?: string;
    now?: Date;
    intervals?: ReadonlyArray<number>;
  },
): DSASnapshot {
  const now = input.now ?? new Date();
  const existing = snapshot.problems[String(input.problemId)] ?? {
    problemId: input.problemId,
    status: "solved_with_help" as const,
    firstSolvedAt: now.toISOString(),
    lastAttemptedAt: null,
    lastReviewedAt: null,
    nextReviewAt: null,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitionCount: 0,
    attemptCount: 0,
    revisionCount: 0,
    personalNotes: "",
    codeSnippet: "",
    bookmarked: false,
  };

  const schedule = computeNextRevisionSchedule({
    currentIntervalDays: existing.intervalDays,
    repetitionCount: existing.repetitionCount,
    easeFactor: existing.easeFactor,
    outcome: input.outcome,
    now,
    intervals: input.intervals,
  });

  const attempt: RevisionAttempt = {
    id: input.id,
    problemId: input.problemId,
    reviewedAt: now.toISOString(),
    outcome: input.outcome,
    durationMinutes: Math.max(0, input.durationMinutes),
    confidenceScore: Math.min(5, Math.max(1, input.confidenceScore)),
    nextReviewAt: schedule.nextReviewAt,
    notes: input.notes ?? "",
  };

  const nextStatus =
    input.outcome === "easy" && existing.revisionCount >= 1 && existing.status === "solved_clean"
      ? "mastered"
      : existing.status;

  const updatedProgress: UserProblemProgress = {
    ...existing,
    status: nextStatus,
    lastReviewedAt: now.toISOString(),
    nextReviewAt: schedule.nextReviewAt,
    easeFactor: schedule.easeFactor,
    intervalDays: schedule.intervalDays,
    repetitionCount: schedule.repetitionCount,
    revisionCount: existing.revisionCount + 1,
  };

  // Revisions increment revisionsCompleted and minutesStudied, NEVER problemsSolved.
  const dailyActivity = upsertDailyActivity(snapshot.dailyActivity, localDayKey(now), {
    revisionsCompleted: 1,
    minutesStudied: Math.max(0, input.durationMinutes),
  });

  return {
    ...snapshot,
    problems: {
      ...snapshot.problems,
      [String(input.problemId)]: updatedProgress,
    },
    revisionAttempts: [attempt, ...snapshot.revisionAttempts],
    dailyActivity,
    updatedAt: now.toISOString(),
  };
}
