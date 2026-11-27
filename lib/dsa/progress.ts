import type {
  DSACurriculum,
  DSADifficulty,
  DSAPhase,
  DSAProblem,
  DSATopic,
} from "@/content/dsa/schema";
import type {
  DailyActivityEntry,
  DSASnapshot,
  LessonProgress,
  ProblemStatus,
  UserProblemProgress,
} from "@/types/dsa";

export type DSAProblemProgressSummary = {
  total: number;
  unseen: number;
  attempted: number;
  solvedWithHelp: number;
  solvedClean: number;
  mastered: number;
  solved: number;
  independentSolved: number;
  percent: number;
  byDifficulty: Record<DSADifficulty, { total: number; solved: number; percent: number }>;
};

export type DSAPhaseProgressSummary = {
  phaseId: string;
  phaseOrder: number;
  problemsSolved: number;
  problemsTotal: number;
  independentSolved: number;
  lessonCompleted: boolean;
  percent: number;
};

export type DSATopicProgressSummary = {
  topicId: string;
  phaseId: string;
  problemsSolved: number;
  problemsTotal: number;
  percent: number;
};

export type DSAOverallProgressSummary = {
  problems: DSAProblemProgressSummary;
  lessonsCompleted: number;
  lessonsTotal: number;
  phasesCompleted: number;
  phasesTotal: number;
  percent: number;
};

export type DSAStreakSummary = {
  currentStreak: number;
  longestStreak: number;
  activeDaysTotal: number;
};

export type DSAHeatmapDay = {
  date: string;
  label: string;
  count: number;
  minutesStudied: number;
  level: 0 | 1 | 2 | 3 | 4;
};

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value * 100) / 100));
}

export function isProblemSolved(status: ProblemStatus): boolean {
  return status === "solved_with_help" || status === "solved_clean" || status === "mastered";
}

export function isIndependentSolve(status: ProblemStatus): boolean {
  return status === "solved_clean" || status === "mastered";
}

export function getProblemProgress(
  snapshot: DSASnapshot,
  problemId: number,
): UserProblemProgress {
  return (
    snapshot.problems[String(problemId)] ?? {
      problemId,
      status: "unseen",
      firstSolvedAt: null,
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
    }
  );
}

export function calculateProblemProgress(
  problems: ReadonlyArray<DSAProblem>,
  snapshot: DSASnapshot,
): DSAProblemProgressSummary {
  const seenIds = new Set<number>();
  let unseen = 0;
  let attempted = 0;
  let solvedWithHelp = 0;
  let solvedClean = 0;
  let mastered = 0;

  const byDifficulty: Record<DSADifficulty, { total: number; solved: number; percent: number }> = {
    Easy: { total: 0, solved: 0, percent: 0 },
    Medium: { total: 0, solved: 0, percent: 0 },
    Hard: { total: 0, solved: 0, percent: 0 },
  };

  for (const problem of problems) {
    if (seenIds.has(problem.id)) continue;
    seenIds.add(problem.id);

    const progress = getProblemProgress(snapshot, problem.id);
    byDifficulty[problem.difficulty].total += 1;

    switch (progress.status) {
      case "unseen":
        unseen += 1;
        break;
      case "attempted":
        attempted += 1;
        break;
      case "solved_with_help":
        solvedWithHelp += 1;
        byDifficulty[problem.difficulty].solved += 1;
        break;
      case "solved_clean":
        solvedClean += 1;
        byDifficulty[problem.difficulty].solved += 1;
        break;
      case "mastered":
        mastered += 1;
        byDifficulty[problem.difficulty].solved += 1;
        break;
    }
  }

  for (const diff of ["Easy", "Medium", "Hard"] as const) {
    const entry = byDifficulty[diff];
    entry.percent = entry.total > 0 ? clampPercent((entry.solved / entry.total) * 100) : 0;
  }

  const total = seenIds.size;
  const solved = solvedWithHelp + solvedClean + mastered;
  const independentSolved = solvedClean + mastered;
  const percent = total > 0 ? clampPercent((solved / total) * 100) : 0;

  return {
    total,
    unseen,
    attempted,
    solvedWithHelp,
    solvedClean,
    mastered,
    solved,
    independentSolved,
    percent,
    byDifficulty,
  };
}

export function isLessonCompleted(
  snapshot: DSASnapshot,
  lessonId: string,
): boolean {
  return snapshot.lessons[lessonId]?.completed === true;
}

export function calculatePhaseProgress(
  phase: DSAPhase,
  problems: ReadonlyArray<DSAProblem>,
  snapshot: DSASnapshot,
): DSAPhaseProgressSummary {
  const phaseProblemIds = new Set(phase.problemIds);
  const phaseProblems = problems.filter((p) => phaseProblemIds.has(p.id));
  const summary = calculateProblemProgress(phaseProblems, snapshot);
  const lessonCompleted = isLessonCompleted(snapshot, phase.lesson.id);

  let percent: number;
  if (summary.total === 0) {
    percent = lessonCompleted ? 100 : 0;
  } else {
    // Weight problems at 80% and lesson completion at 20% when problems exist.
    const problemRatio = summary.solved / summary.total;
    const lessonRatio = lessonCompleted ? 1 : 0;
    percent = clampPercent((problemRatio * 0.8 + lessonRatio * 0.2) * 100);
  }

  return {
    phaseId: phase.id,
    phaseOrder: phase.order,
    problemsSolved: summary.solved,
    problemsTotal: summary.total,
    independentSolved: summary.independentSolved,
    lessonCompleted,
    percent,
  };
}

export function calculateTopicProgress(
  topic: DSATopic,
  phase: DSAPhase,
  problems: ReadonlyArray<DSAProblem>,
  snapshot: DSASnapshot,
): DSATopicProgressSummary {
  const phaseProblemIds = new Set(phase.problemIds);
  const phaseProblems = problems.filter((p) => phaseProblemIds.has(p.id));
  const topicCount = Math.max(1, phase.topics.length);
  const topicIndex = Math.max(
    0,
    phase.topics.findIndex((t) => t.id === topic.id),
  );

  // Distribute phase problems deterministically across topics if multiple topics exist.
  const assignedProblems = phaseProblems.filter((_, idx) => idx % topicCount === topicIndex);
  const summary = calculateProblemProgress(assignedProblems, snapshot);

  return {
    topicId: topic.id,
    phaseId: phase.id,
    problemsSolved: summary.solved,
    problemsTotal: summary.total,
    percent:
      summary.total > 0
        ? summary.percent
        : isLessonCompleted(snapshot, phase.lesson.id)
          ? 100
          : 0,
  };
}

export function calculateOverallProgress(
  curriculum: DSACurriculum,
  snapshot: DSASnapshot,
): DSAOverallProgressSummary {
  const problemsSummary = calculateProblemProgress(curriculum.problems, snapshot);
  const phaseSummaries = curriculum.phases.map((phase) =>
    calculatePhaseProgress(phase, curriculum.problems, snapshot),
  );

  const lessonsCompleted = phaseSummaries.filter((p) => p.lessonCompleted).length;
  const lessonsTotal = curriculum.phases.length;
  const phasesCompleted = phaseSummaries.filter((p) => p.percent >= 100).length;

  return {
    problems: problemsSummary,
    lessonsCompleted,
    lessonsTotal,
    phasesCompleted,
    phasesTotal: curriculum.phases.length,
    percent: problemsSummary.percent,
  };
}

export function localDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function isActiveDay(entry: DailyActivityEntry | undefined): boolean {
  if (!entry) return false;
  return (
    entry.problemsSolved > 0 ||
    entry.problemsAttempted > 0 ||
    entry.revisionsCompleted > 0 ||
    entry.lessonsCompleted > 0 ||
    entry.minutesStudied > 0
  );
}

export function calculateDSAStreak(
  dailyActivity: Record<string, DailyActivityEntry>,
  now = new Date(),
): DSAStreakSummary {
  const activeDates = Object.entries(dailyActivity)
    .filter(([, entry]) => isActiveDay(entry))
    .map(([date]) => date)
    .sort();

  const activeSet = new Set(activeDates);
  const today = startOfLocalDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  let cursor: Date | null = null;
  if (activeSet.has(localDayKey(today))) {
    cursor = today;
  } else if (activeSet.has(localDayKey(yesterday))) {
    cursor = yesterday;
  }

  let currentStreak = 0;
  if (cursor) {
    while (activeSet.has(localDayKey(cursor))) {
      currentStreak += 1;
      cursor = new Date(cursor);
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  let longestStreak = 0;
  let run = 0;
  let prevDayMs: number | null = null;
  for (const dateStr of activeDates) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dayMs = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
    if (prevDayMs !== null && dayMs - prevDayMs === 86_400_000) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDayMs = dayMs;
  }

  return {
    currentStreak,
    longestStreak,
    activeDaysTotal: activeSet.size,
  };
}

export function buildDSAHeatmap(
  dailyActivity: Record<string, DailyActivityEntry>,
  now = new Date(),
  weeks = 12,
): DSAHeatmapDay[] {
  const today = startOfLocalDay(now);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  monday.setDate(monday.getDate() - (weeks - 1) * 7);

  const days: DSAHeatmapDay[] = [];
  for (let i = 0; i < weeks * 7; i += 1) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const key = localDayKey(date);
    const entry = date > today ? undefined : dailyActivity[key];

    const actionCount = entry
      ? entry.problemsSolved + entry.revisionsCompleted + entry.lessonsCompleted
      : 0;
    const count =
      actionCount > 0
        ? actionCount
        : entry && (entry.problemsAttempted > 0 || entry.minutesStudied > 0)
          ? 1
          : 0;

    const level: DSAHeatmapDay["level"] =
      count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;

    days.push({
      date: key,
      label: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      count,
      minutesStudied: entry?.minutesStudied ?? 0,
      level,
    });
  }

  return days;
}

export function upsertDailyActivity(
  dailyActivity: Record<string, DailyActivityEntry>,
  dateKey: string,
  delta: Partial<Omit<DailyActivityEntry, "date">>,
): Record<string, DailyActivityEntry> {
  const existing = dailyActivity[dateKey] ?? {
    date: dateKey,
    problemsSolved: 0,
    problemsAttempted: 0,
    revisionsCompleted: 0,
    lessonsCompleted: 0,
    minutesStudied: 0,
  };

  return {
    ...dailyActivity,
    [dateKey]: {
      date: dateKey,
      problemsSolved: Math.max(0, existing.problemsSolved + (delta.problemsSolved ?? 0)),
      problemsAttempted: Math.max(
        0,
        existing.problemsAttempted + (delta.problemsAttempted ?? 0),
      ),
      revisionsCompleted: Math.max(
        0,
        existing.revisionsCompleted + (delta.revisionsCompleted ?? 0),
      ),
      lessonsCompleted: Math.max(
        0,
        existing.lessonsCompleted + (delta.lessonsCompleted ?? 0),
      ),
      minutesStudied: Math.max(0, existing.minutesStudied + (delta.minutesStudied ?? 0)),
    },
  };
}

/**
 * Visiting/opening a lesson records `lastVisitedAt` without marking it completed.
 */
export function recordLessonVisit(
  snapshot: DSASnapshot,
  lessonId: string,
  phaseOrder: number,
  now = new Date(),
): DSASnapshot {
  const existing: LessonProgress = snapshot.lessons[lessonId] ?? {
    lessonId,
    phaseOrder,
    completed: false,
    completedSections: [],
    lastVisitedAt: null,
    completedAt: null,
    notes: "",
  };

  return {
    ...snapshot,
    lessons: {
      ...snapshot.lessons,
      [lessonId]: {
        ...existing,
        lastVisitedAt: now.toISOString(),
      },
    },
    updatedAt: now.toISOString(),
  };
}
