import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { DSACurriculum, DSAPhase, DSAProblem } from "@/content/dsa/schema";
import {
  createDSABackupFile,
  createUndoStack,
  parseDSABackupFile,
  popUndoSnapshot,
  pushUndoSnapshot,
} from "@/lib/dsa/backup";
import {
  createEmptyDSASnapshot,
  readLocalDSASnapshot,
  updateLocalDSASnapshot,
} from "@/lib/dsa/local-store";
import {
  evaluateMockInterviewSession,
  selectMockInterviewQuestions,
} from "@/lib/dsa/mock-interview";
import {
  buildDSAHeatmap,
  calculateDSAStreak,
  calculateOverallProgress,
  calculatePhaseProgress,
  calculateProblemProgress,
  clampPercent,
  recordLessonVisit,
} from "@/lib/dsa/progress";
import { calculateDSAReadiness, DSA_READINESS_CATEGORIES } from "@/lib/dsa/readiness";
import {
  applyRevisionAttempt,
  buildRevisionQueue,
  computeNextRevisionSchedule,
  DEFAULT_REVISION_INTERVALS,
} from "@/lib/dsa/revision";
import { buildDSATimeline } from "@/lib/dsa/timeline";

function makeProblem(
  id: number,
  phaseOrder: number,
  difficulty: DSAProblem["difficulty"] = "Medium",
): DSAProblem {
  return {
    id,
    slug: `problem-${id}`,
    title: `Problem ${id}`,
    phaseOrder,
    orderInPhase: ((id - 1) % 10) + 1,
    url: `https://leetcode.com/problems/problem-${id}/`,
    difficulty,
    isPremium: false,
    pattern: "Test Pattern",
    optimalTime: "O(n)",
    optimalSpace: "O(1)",
    hints: ["Hint 1"],
    keyInsight: "Key insight",
    approachSteps: ["Step 1"],
    relatedProblemIds: [],
    resources: [],
  };
}

function makePhase(order: number, problemIds: number[]): DSAPhase {
  return {
    id: `phase-${order}`,
    order,
    title: `Phase ${order}`,
    subtitle: `Subtitle ${order}`,
    summary: `Summary ${order}`,
    estimatedWeeks: order === 0 ? 0 : 1,
    visualizerId: "complexity-curves",
    lesson: {
      id: `lesson-${order}`,
      phaseId: `phase-${order}`,
      title: `Lesson ${order}`,
      visualizerId: "complexity-curves",
      estimatedMinutes: 30,
      sections: {
        overview: "Overview",
        prerequisites: [],
        whenToUse: ["When needed"],
        whenNotToUse: ["When not needed"],
        coreInvariants: ["Invariant"],
        visualWalkthrough: "Walkthrough",
        pythonTemplate: "def solve(): pass",
        templateAnnotations: [{ line: "def solve(): pass", explanation: "Entry" }],
        complexityAnalysis: { time: "O(n)", space: "O(1)", explanation: "Linear" },
        variants: [{ name: "Standard", description: "Base", exampleProblemId: null }],
        edgeCases: ["Empty"],
        commonMistakes: [{ mistake: "Off by one", fix: "Check bounds" }],
        interviewTips: ["Think aloud"],
        practiceBridge: "Practice",
        summaryTakeaways: ["Key point"],
      },
    },
    topics: [
      {
        id: `topic-${order}-1`,
        phaseId: `phase-${order}`,
        title: `Topic ${order}`,
        summary: "Topic summary",
        order: 1,
        subtopics: [{ id: `sub-${order}-1`, title: "Subtopic 1", order: 1 }],
        resources: [],
      },
    ],
    problemIds,
    resources: [],
  };
}

function makeTestCurriculum(): DSACurriculum {
  const problems: DSAProblem[] = [];
  const phases: DSAPhase[] = [makePhase(0, [])];
  let nextId = 1;
  for (let p = 1; p <= 18; p += 1) {
    const ids: number[] = [];
    for (let k = 0; k < 10; k += 1) {
      const diff: DSAProblem["difficulty"] = k < 3 ? "Easy" : k < 8 ? "Medium" : "Hard";
      problems.push(makeProblem(nextId, p, diff));
      ids.push(nextId);
      nextId += 1;
    }
    phases.push(makePhase(p, ids));
  }
  return { version: 1, phases, problems };
}

describe("DSA Engine — Progress, Streaks & Heatmap", () => {
  it("clamps percentages to 0..100 and never double-counts solved problems", () => {
    expect(clampPercent(-12)).toBe(0);
    expect(clampPercent(145.6)).toBe(100);
    expect(clampPercent(Number.NaN)).toBe(0);

    const curriculum = makeTestCurriculum();
    const snapshot = createEmptyDSASnapshot();
    snapshot.problems["1"] = {
      problemId: 1,
      status: "solved_clean",
      firstSolvedAt: "2026-11-01T10:00:00.000Z",
      lastAttemptedAt: "2026-11-02T10:00:00.000Z",
      lastReviewedAt: "2026-11-03T10:00:00.000Z",
      nextReviewAt: "2026-11-10T10:00:00.000Z",
      easeFactor: 2.5,
      intervalDays: 7,
      repetitionCount: 2,
      attemptCount: 5,
      revisionCount: 4,
      personalNotes: "",
      codeSnippet: "",
      bookmarked: false,
    };

    const summary = calculateProblemProgress(
      [curriculum.problems[0]!, curriculum.problems[0]!, curriculum.problems[1]!],
      snapshot,
    );
    expect(summary.total).toBe(2);
    expect(summary.solved).toBe(1);
    expect(summary.percent).toBe(50);

    const overall = calculateOverallProgress(curriculum, snapshot);
    expect(overall.problems.solved).toBe(1);
    expect(overall.problems.total).toBe(180);
  });

  it("opening a lesson records lastVisitedAt without marking it complete", () => {
    const curriculum = makeTestCurriculum();
    const initial = createEmptyDSASnapshot(new Date("2026-11-10T10:00:00.000Z"));
    const visited = recordLessonVisit(
      initial,
      "lesson-1",
      1,
      new Date("2026-11-10T10:05:00.000Z"),
    );

    expect(visited.lessons["lesson-1"]?.lastVisitedAt).toBe("2026-11-10T10:05:00.000Z");
    expect(visited.lessons["lesson-1"]?.completed).toBe(false);

    const phaseProgress = calculatePhaseProgress(
      curriculum.phases[1]!,
      curriculum.problems,
      visited,
    );
    expect(phaseProgress.lessonCompleted).toBe(false);
    expect(phaseProgress.percent).toBe(0);
  });

  it("computes real streaks and 12w/52w heatmaps from dailyActivity", () => {
    const now = new Date(2026, 10, 20, 12, 0, 0); // Nov 20, 2026
    const dailyActivity = {
      "2026-11-15": {
        date: "2026-11-15",
        problemsSolved: 1,
        problemsAttempted: 1,
        revisionsCompleted: 0,
        lessonsCompleted: 0,
        minutesStudied: 30,
      },
      "2026-11-18": {
        date: "2026-11-18",
        problemsSolved: 2,
        problemsAttempted: 2,
        revisionsCompleted: 1,
        lessonsCompleted: 0,
        minutesStudied: 60,
      },
      "2026-11-19": {
        date: "2026-11-19",
        problemsSolved: 0,
        problemsAttempted: 0,
        revisionsCompleted: 2,
        lessonsCompleted: 0,
        minutesStudied: 25,
      },
      "2026-11-20": {
        date: "2026-11-20",
        problemsSolved: 1,
        problemsAttempted: 1,
        revisionsCompleted: 0,
        lessonsCompleted: 1,
        minutesStudied: 45,
      },
    };

    const streak = calculateDSAStreak(dailyActivity, now);
    expect(streak.currentStreak).toBe(3);
    expect(streak.longestStreak).toBe(3);
    expect(streak.activeDaysTotal).toBe(4);

    const heatmap12w = buildDSAHeatmap(dailyActivity, now, 12);
    const heatmap52w = buildDSAHeatmap(dailyActivity, now, 52);
    expect(heatmap12w).toHaveLength(12 * 7);
    expect(heatmap52w).toHaveLength(52 * 7);
    expect(heatmap12w.find((d) => d.date === "2026-11-18")?.count).toBe(3);
  });
});

describe("DSA Engine — Spaced Repetition", () => {
  it("supports default 1/3/7/14/30d intervals, custom intervals, and 4 outcomes", () => {
    const now = new Date("2026-11-10T09:00:00.000Z");
    expect(DEFAULT_REVISION_INTERVALS).toEqual([1, 3, 7, 14, 30]);

    const good1 = computeNextRevisionSchedule({
      currentIntervalDays: 0,
      repetitionCount: 0,
      easeFactor: 2.5,
      outcome: "good",
      now,
    });
    expect(good1.intervalDays).toBe(1);
    expect(good1.repetitionCount).toBe(1);

    const good2 = computeNextRevisionSchedule({
      currentIntervalDays: good1.intervalDays,
      repetitionCount: good1.repetitionCount,
      easeFactor: good1.easeFactor,
      outcome: "good",
      now,
    });
    expect(good2.intervalDays).toBe(3);

    const again = computeNextRevisionSchedule({
      currentIntervalDays: 14,
      repetitionCount: 4,
      easeFactor: 2.5,
      outcome: "again",
      now,
    });
    expect(again.intervalDays).toBe(1);
    expect(again.repetitionCount).toBe(0);
    expect(again.easeFactor).toBe(2.3);

    const hard = computeNextRevisionSchedule({
      currentIntervalDays: 10,
      repetitionCount: 3,
      easeFactor: 2.5,
      outcome: "hard",
      now,
    });
    expect(hard.intervalDays).toBe(12);

    const easyCustom = computeNextRevisionSchedule({
      currentIntervalDays: 0,
      repetitionCount: 0,
      easeFactor: 2.5,
      outcome: "easy",
      now,
      intervals: [2, 5, 10],
    });
    expect(easyCustom.intervalDays).toBe(5);
    expect(easyCustom.easeFactor).toBe(2.65);
  });

  it("classifies overdue/due/upcoming/completed and never counts revisions as newly solved", () => {
    const curriculum = makeTestCurriculum();
    const now = new Date(2026, 10, 20, 12, 0, 0);
    let snapshot = createEmptyDSASnapshot(now);

    snapshot.problems["1"] = {
      problemId: 1,
      status: "solved_clean",
      firstSolvedAt: "2026-11-15T10:00:00.000Z",
      lastAttemptedAt: "2026-11-15T10:00:00.000Z",
      lastReviewedAt: null,
      nextReviewAt: new Date(2026, 10, 18, 10, 0, 0).toISOString(),
      easeFactor: 2.5,
      intervalDays: 1,
      repetitionCount: 1,
      attemptCount: 1,
      revisionCount: 0,
      personalNotes: "",
      codeSnippet: "",
      bookmarked: false,
    };
    snapshot.problems["2"] = {
      ...snapshot.problems["1"],
      problemId: 2,
      nextReviewAt: new Date(2026, 10, 20, 18, 0, 0).toISOString(),
    };
    snapshot.problems["3"] = {
      ...snapshot.problems["1"],
      problemId: 3,
      nextReviewAt: new Date(2026, 10, 25, 10, 0, 0).toISOString(),
    };
    snapshot.problems["4"] = {
      ...snapshot.problems["1"],
      problemId: 4,
      nextReviewAt: null,
      revisionCount: 2,
    };

    const queue = buildRevisionQueue(curriculum.problems, snapshot, now);
    expect(queue.overdue.map((i) => i.problem.id)).toEqual([1]);
    expect(queue.due.map((i) => i.problem.id)).toEqual([2]);
    expect(queue.upcoming.map((i) => i.problem.id)).toEqual([3]);
    expect(queue.completed.map((i) => i.problem.id)).toEqual([4]);
    expect(queue.totalPending).toBe(2);

    snapshot = applyRevisionAttempt(snapshot, {
      id: "rev-1",
      problemId: 1,
      outcome: "good",
      durationMinutes: 15,
      confidenceScore: 4,
      now,
    });
    expect(snapshot.revisionAttempts).toHaveLength(1);
    expect(snapshot.dailyActivity["2026-11-20"]?.revisionsCompleted).toBe(1);
    expect(snapshot.dailyActivity["2026-11-20"]?.problemsSolved).toBe(0);
  });
});

describe("DSA Engine — Timeline, Readiness & Mock Interview", () => {
  it("projects default 16w and custom schedules with on-track/behind status", () => {
    const curriculum = makeTestCurriculum();
    const snapshot = createEmptyDSASnapshot();
    const now = new Date(2026, 10, 29, 12, 0, 0); // 4 weeks after Nov 1, 2026

    const unset = buildDSATimeline(curriculum, snapshot, {}, now);
    expect(unset.projectedWeeks).toBe(16);
    expect(unset.status).toBe("unset");
    expect(unset.weeklyBreakdown).toHaveLength(16);

    const behind = buildDSATimeline(
      curriculum,
      snapshot,
      { startDate: "2026-11-01" },
      now,
    );
    expect(behind.status).toBe("behind");
    expect(behind.currentWeek).toBe(5);

    const custom = buildDSATimeline(
      curriculum,
      snapshot,
      {
        dailyHours: 3,
        studyDaysPerWeek: 5,
        revisionDaysPerWeek: 2,
        startDate: "2026-11-29",
      },
      now,
    );
    expect(custom.weeklyStudyHours).toBe(15);
    expect(custom.weeklyRevisionHours).toBe(6);
    expect(custom.status).toBe("on_track");
  });

  it("scores readiness across 13 categories and 7 milestones weighted by quality", () => {
    const curriculum = makeTestCurriculum();
    const cleanSnap = createEmptyDSASnapshot();
    const helpedSnap = createEmptyDSASnapshot();

    for (let id = 1; id <= 10; id += 1) {
      cleanSnap.problems[String(id)] = {
        problemId: id,
        status: "solved_clean",
        firstSolvedAt: "2026-11-10T10:00:00.000Z",
        lastAttemptedAt: "2026-11-10T10:00:00.000Z",
        lastReviewedAt: null,
        nextReviewAt: null,
        easeFactor: 2.5,
        intervalDays: 1,
        repetitionCount: 1,
        attemptCount: 1,
        revisionCount: 0,
        personalNotes: "",
        codeSnippet: "",
        bookmarked: false,
      };
      helpedSnap.problems[String(id)] = {
        ...cleanSnap.problems[String(id)]!,
        status: "solved_with_help",
      };
    }

    const cleanReport = calculateDSAReadiness(curriculum, cleanSnap);
    const helpedReport = calculateDSAReadiness(curriculum, helpedSnap);

    expect(DSA_READINESS_CATEGORIES).toHaveLength(13);
    expect(cleanReport.categories).toHaveLength(13);
    expect(cleanReport.milestones).toHaveLength(7);
    expect(cleanReport.overallScore).toBeGreaterThan(helpedReport.overallScore);
    expect(cleanReport.weakAreas.length).toBeGreaterThan(0);
  });

  it("selects balanced mock interview questions and evaluates sessions", () => {
    const curriculum = makeTestCurriculum();
    const q30 = selectMockInterviewQuestions(curriculum.problems, {
      durationMinutes: 30,
      mode: "random",
      seed: 42,
    });
    const q45 = selectMockInterviewQuestions(curriculum.problems, {
      durationMinutes: 45,
      mode: "mixed_easy_medium",
      seed: 42,
    });
    const q60 = selectMockInterviewQuestions(curriculum.problems, {
      durationMinutes: 60,
      mode: "product_company",
      seed: 42,
    });

    expect(q30).toHaveLength(1);
    expect(q45).toHaveLength(2);
    expect(q60).toHaveLength(3);
    expect(q45.some((p) => p.difficulty === "Easy")).toBe(true);

    const evaluation = evaluateMockInterviewSession({
      durationMinutes: 45,
      problemIds: q45.map((p) => p.id),
      results: [
        {
          problemId: q45[0]!.id,
          solved: true,
          timeSpentMinutes: 18,
          usedHint: false,
          codeQualityScore: 5,
          communicationScore: 4,
          submittedCode: "",
          testsPassed: 0,
          testsTotal: 0,
          runtimeMs: null,
          timedOut: false,
          sandboxVerified: false,
        },
        {
          problemId: q45[1]!.id,
          solved: true,
          timeSpentMinutes: 22,
          usedHint: true,
          codeQualityScore: 4,
          communicationScore: 4,
          submittedCode: "",
          testsPassed: 0,
          testsTotal: 0,
          runtimeMs: null,
          timedOut: false,
          sandboxVerified: false,
        },
      ],
    });
    expect(evaluation.solvedCount).toBe(2);
    expect(evaluation.passed).toBe(true);
    expect(evaluation.overallScore).toBeGreaterThanOrEqual(70);
  });
});

describe("DSA Engine — Backup, Undo, Local Store & Migration", () => {
  it("validates DSABackupFile strictly and supports undo stack", () => {
    const snap = createEmptyDSASnapshot();
    const backup = createDSABackupFile(snap);
    const parsed = parseDSABackupFile(backup);
    expect(parsed.ok).toBe(true);

    const invalid = parseDSABackupFile({ format: "wrong", version: 99, data: {} });
    expect(invalid.ok).toBe(false);

    let stack = createUndoStack(5);
    stack = pushUndoSnapshot(stack, snap);
    const popped = popUndoSnapshot(stack);
    expect(popped.snapshot).not.toBeNull();
    expect(popUndoSnapshot(popped.stack).snapshot).toBeNull();
  });

  it("writes and reads local DSA store atomically", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dsa-store-test-"));
    const storePath = join(dir, "dsa-store.json");
    try {
      const initial = await readLocalDSASnapshot(storePath);
      expect(initial.problems).toEqual({});

      await updateLocalDSASnapshot(
        (curr) => ({
          ...curr,
          settings: { ...curr.settings, dailyProblemTarget: 4 },
        }),
        storePath,
      );

      const reloaded = await readLocalDSASnapshot(storePath);
      expect(reloaded.settings.dailyProblemTarget).toBe(4);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("has additive 0003_dsa_tracker.sql migration with all 7 DSA tables", () => {
    const sql = readFileSync(
      new URL("../drizzle/0003_dsa_tracker.sql", import.meta.url),
      "utf8",
    );
    expect(sql).not.toMatch(/DROP\s+TABLE/i);
    expect(sql).not.toMatch(/TRUNCATE/i);
    expect(sql).not.toMatch(/DROP\s+COLUMN/i);
    for (const table of [
      "dsa_user_problem_progress",
      "dsa_problem_attempts",
      "dsa_revision_attempts",
      "dsa_lesson_progress",
      "dsa_daily_activity",
      "dsa_study_goals",
      "dsa_mock_interviews",
    ]) {
      expect(sql).toContain(table);
    }
  });
});
