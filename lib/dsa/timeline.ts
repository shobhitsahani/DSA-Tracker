import type { DSACurriculum } from "@/content/dsa/schema";
import {
  calculateOverallProgress,
  localDayKey,
  startOfLocalDay,
} from "@/lib/dsa/progress";
import type { DSASnapshot } from "@/types/dsa";

export type DSATimelineConfig = {
  totalWeeks: number;
  dailyHours: number;
  studyDaysPerWeek: number;
  revisionDaysPerWeek: number;
  startDate: string | null;
};

export const DEFAULT_DSA_TIMELINE_CONFIG: DSATimelineConfig = {
  totalWeeks: 16,
  dailyHours: 2,
  studyDaysPerWeek: 6,
  revisionDaysPerWeek: 1,
  startDate: null,
};

export type DSATimelineStatus =
  | "unset"
  | "not_started"
  | "ahead"
  | "on_track"
  | "behind"
  | "complete";

export type DSAWeeklyPlanItem = {
  weekNumber: number;
  startDate: string | null;
  endDate: string | null;
  targetCumulativeProblems: number;
  targetProblemsThisWeek: number;
  studyHours: number;
  revisionHours: number;
  phaseOrders: number[];
};

export type DSATimelineProjection = {
  config: DSATimelineConfig;
  projectedWeeks: number;
  weeklyStudyHours: number;
  weeklyRevisionHours: number;
  problemsPerWeek: number;
  expectedProblemsByNow: number;
  actualProblemsSolved: number;
  deltaProblems: number;
  currentWeek: number | null;
  estimatedCompletionDate: string | null;
  status: DSATimelineStatus;
  weeklyBreakdown: DSAWeeklyPlanItem[];
};

const DAY_MS = 86_400_000;

function parseLocalDate(isoDate: string): Date {
  const [y = 1970, m = 1, d = 1] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function buildDSATimeline(
  curriculum: DSACurriculum,
  snapshot: DSASnapshot,
  customConfig: Partial<DSATimelineConfig> = {},
  now = new Date(),
): DSATimelineProjection {
  const dailyHours = Math.max(0.5, customConfig.dailyHours ?? DEFAULT_DSA_TIMELINE_CONFIG.dailyHours);
  const studyDaysPerWeek = Math.max(
    1,
    Math.min(7, customConfig.studyDaysPerWeek ?? DEFAULT_DSA_TIMELINE_CONFIG.studyDaysPerWeek),
  );
  const revisionDaysPerWeek = Math.max(
    0,
    Math.min(7 - studyDaysPerWeek, customConfig.revisionDaysPerWeek ?? DEFAULT_DSA_TIMELINE_CONFIG.revisionDaysPerWeek),
  );

  // Baseline 16 weeks at 2h/day * 6 study days = 192 total study hours.
  const baselineStudyHours = 16 * 2 * 6;
  const weeklyStudyHours = Math.round(dailyHours * studyDaysPerWeek * 10) / 10;
  const weeklyRevisionHours = Math.round(dailyHours * revisionDaysPerWeek * 10) / 10;

  const projectedWeeks =
    customConfig.totalWeeks ??
    Math.max(4, Math.min(52, Math.ceil(baselineStudyHours / weeklyStudyHours)));

  const config: DSATimelineConfig = {
    totalWeeks: projectedWeeks,
    dailyHours,
    studyDaysPerWeek,
    revisionDaysPerWeek,
    startDate: customConfig.startDate ?? null,
  };

  const overall = calculateOverallProgress(curriculum, snapshot);
  const totalProblems = overall.problems.total;
  const actualProblemsSolved = overall.problems.solved;

  const timedPhases = curriculum.phases
    .filter((p) => p.problemIds.length > 0)
    .sort((a, b) => a.order - b.order);

  const weeklyBreakdown: DSAWeeklyPlanItem[] = [];
  const startObj = config.startDate ? startOfLocalDay(parseLocalDate(config.startDate)) : null;

  let prevCumulative = 0;
  for (let w = 1; w <= projectedWeeks; w += 1) {
    const targetCumulative = Math.round((totalProblems * w) / projectedWeeks);
    const targetThisWeek = Math.max(0, targetCumulative - prevCumulative);
    prevCumulative = targetCumulative;

    const phaseStartIdx = Math.floor(((w - 1) / projectedWeeks) * timedPhases.length);
    const phaseEndIdx = Math.min(
      timedPhases.length - 1,
      Math.floor((w / projectedWeeks) * timedPhases.length),
    );
    const phaseOrders: number[] = [];
    for (let idx = phaseStartIdx; idx <= phaseEndIdx; idx += 1) {
      const phase = timedPhases[idx];
      if (phase) phaseOrders.push(phase.order);
    }

    let weekStartStr: string | null = null;
    let weekEndStr: string | null = null;
    if (startObj) {
      const ws = new Date(startObj.getTime() + (w - 1) * 7 * DAY_MS);
      const we = new Date(ws.getTime() + 6 * DAY_MS);
      weekStartStr = localDayKey(ws);
      weekEndStr = localDayKey(we);
    }

    weeklyBreakdown.push({
      weekNumber: w,
      startDate: weekStartStr,
      endDate: weekEndStr,
      targetCumulativeProblems: targetCumulative,
      targetProblemsThisWeek: targetThisWeek,
      studyHours: weeklyStudyHours,
      revisionHours: weeklyRevisionHours,
      phaseOrders,
    });
  }

  let currentWeek: number | null = null;
  let expectedProblemsByNow = 0;
  let estimatedCompletionDate: string | null = null;
  let status: DSATimelineStatus;

  if (actualProblemsSolved >= totalProblems && totalProblems > 0) {
    status = "complete";
  } else if (!startObj) {
    status = "unset";
  } else {
    const today = startOfLocalDay(now);
    const elapsedDays = Math.floor((today.getTime() - startObj.getTime()) / DAY_MS);
    const endDate = new Date(startObj.getTime() + (projectedWeeks * 7 - 1) * DAY_MS);
    estimatedCompletionDate = localDayKey(endDate);

    if (elapsedDays < 0) {
      status = "not_started";
    } else {
      const elapsedWeeks = elapsedDays / 7;
      currentWeek = Math.min(projectedWeeks, Math.floor(elapsedWeeks) + 1);
      expectedProblemsByNow = Math.min(
        totalProblems,
        Math.round((Math.min(projectedWeeks, elapsedWeeks) / projectedWeeks) * totalProblems),
      );
      const delta = actualProblemsSolved - expectedProblemsByNow;
      if (delta >= 3) status = "ahead";
      else if (delta < -2) status = "behind";
      else status = "on_track";
    }
  }

  return {
    config,
    projectedWeeks,
    weeklyStudyHours,
    weeklyRevisionHours,
    problemsPerWeek: Math.round((totalProblems / projectedWeeks) * 10) / 10,
    expectedProblemsByNow,
    actualProblemsSolved,
    deltaProblems: actualProblemsSolved - expectedProblemsByNow,
    currentWeek,
    estimatedCompletionDate,
    status,
    weeklyBreakdown,
  };
}
