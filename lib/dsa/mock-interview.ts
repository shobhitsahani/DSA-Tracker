import type { DSADifficulty, DSAProblem } from "@/content/dsa/schema";
import { clampPercent } from "@/lib/dsa/progress";
import type { MockInterviewResult, MockInterviewSession } from "@/types/dsa";

export type MockInterviewDuration = 30 | 45 | 60;

export type MockInterviewMode =
  "random" | "topic" | "difficulty" | "mixed_easy_medium" | "product_company";

export type MockInterviewSelectionOptions = {
  durationMinutes: MockInterviewDuration;
  mode: MockInterviewMode;
  phaseOrder?: number;
  difficulty?: DSADifficulty;
  excludeProblemIds?: number[];
  seed?: number;
};

export type MockInterviewEvaluation = {
  overallScore: number;
  solvedCount: number;
  totalCount: number;
  usedHintsCount: number;
  totalTimeMinutes: number;
  avgCodeQuality: number | null;
  avgCommunication: number | null;
  passed: boolean;
};

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function deterministicShuffle<T>(items: ReadonlyArray<T>, seed?: number): T[] {
  const copy = [...items];
  const rand = seed !== undefined ? createSeededRandom(seed) : Math.random;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function targetQuestionCount(durationMinutes: MockInterviewDuration): number {
  if (durationMinutes === 30) return 1;
  if (durationMinutes === 45) return 2;
  return 3;
}

export function selectMockInterviewQuestions(
  problems: ReadonlyArray<DSAProblem>,
  options: MockInterviewSelectionOptions,
): DSAProblem[] {
  const exclude = new Set(options.excludeProblemIds ?? []);
  const available = problems.filter((p) => !exclude.has(p.id) && !p.isPremium);
  const pool =
    available.length > 0 ? available : problems.filter((p) => !exclude.has(p.id));
  const count = targetQuestionCount(options.durationMinutes);

  if (pool.length === 0) return [];

  let candidates: DSAProblem[] = [];

  switch (options.mode) {
    case "topic": {
      const filtered =
        options.phaseOrder !== undefined
          ? pool.filter((p) => p.phaseOrder === options.phaseOrder)
          : pool;
      candidates = deterministicShuffle(
        filtered.length > 0 ? filtered : pool,
        options.seed,
      );
      return candidates.slice(0, count);
    }
    case "difficulty": {
      const targetDiff = options.difficulty ?? "Medium";
      const filtered = pool.filter((p) => p.difficulty === targetDiff);
      candidates = deterministicShuffle(
        filtered.length > 0 ? filtered : pool,
        options.seed,
      );
      return candidates.slice(0, count);
    }
    case "mixed_easy_medium": {
      const easy = deterministicShuffle(
        pool.filter((p) => p.difficulty === "Easy"),
        options.seed,
      );
      const medium = deterministicShuffle(
        pool.filter((p) => p.difficulty === "Medium"),
        options.seed !== undefined ? options.seed + 1 : undefined,
      );
      const picked: DSAProblem[] = [];
      if (easy[0]) picked.push(easy[0]);
      for (const m of medium) {
        if (picked.length >= count) break;
        if (!picked.some((p) => p.id === m.id)) picked.push(m);
      }
      for (const p of deterministicShuffle(pool, options.seed)) {
        if (picked.length >= count) break;
        if (!picked.some((x) => x.id === p.id)) picked.push(p);
      }
      return picked.slice(0, count);
    }
    case "product_company": {
      // Product company style: prioritize Medium/Hard from high-signal interview phases (trees, graphs, DP, sliding window, binary search).
      const highSignalPhases = new Set([2, 3, 5, 7, 9, 11, 13, 16, 17]);
      const primary = deterministicShuffle(
        pool.filter((p) => highSignalPhases.has(p.phaseOrder) && p.difficulty !== "Easy"),
        options.seed,
      );
      const secondary = deterministicShuffle(pool, options.seed);
      const combined = [
        ...primary,
        ...secondary.filter((p) => !primary.some((x) => x.id === p.id)),
      ];
      return combined.slice(0, count);
    }
    case "random":
    default: {
      candidates = deterministicShuffle(pool, options.seed);
      return candidates.slice(0, count);
    }
  }
}

/** Derives authoritative `solved` from E2B verification and test counts. */
export function normalizeMockInterviewResult(
  result: MockInterviewResult,
): MockInterviewResult {
  const testsTotal = Math.max(0, result.testsTotal ?? 0);
  const testsPassed = Math.min(testsTotal, Math.max(0, result.testsPassed ?? 0));
  const sandboxVerified = Boolean(result.sandboxVerified);
  return {
    ...result,
    testsPassed,
    testsTotal,
    sandboxVerified,
    solved: sandboxVerified && testsTotal > 0 && testsPassed === testsTotal,
  };
}

export function evaluateMockInterviewSession(
  session: Pick<MockInterviewSession, "durationMinutes" | "problemIds" | "results">,
): MockInterviewEvaluation {
  const totalCount = session.problemIds.length;
  const resultsById = new Map<number, MockInterviewResult>(
    session.results.map((r) => [r.problemId, r]),
  );

  let solvedCount = 0;
  let usedHintsCount = 0;
  let totalTimeMinutes = 0;
  let codeQualitySum = 0;
  let codeQualityCount = 0;
  let commSum = 0;
  let commCount = 0;
  let points = 0;

  for (const problemId of session.problemIds) {
    const res = resultsById.get(problemId);
    if (!res) continue;

    totalTimeMinutes += res.timeSpentMinutes;
    if (res.usedHint) usedHintsCount += 1;

    if (res.codeQualityScore !== null) {
      codeQualitySum += res.codeQualityScore;
      codeQualityCount += 1;
    }
    if (res.communicationScore !== null) {
      commSum += res.communicationScore;
      commCount += 1;
    }

    const qualityBonus =
      res.codeQualityScore !== null ? (res.codeQualityScore - 3) * 0.04 : 0;
    const commBonus =
      res.communicationScore !== null ? (res.communicationScore - 3) * 0.04 : 0;

    if (res.sandboxVerified && res.testsTotal > 0) {
      const passRate = Math.max(0, Math.min(1, res.testsPassed / res.testsTotal));
      if (res.testsPassed === res.testsTotal) {
        solvedCount += 1;
      }
      const base = passRate * (res.usedHint ? 0.75 : 1.0);
      const scaledBonus = (qualityBonus + commBonus) * passRate;
      points += Math.max(0, Math.min(1.1, base + scaledBonus));
    } else if (res.solved) {
      solvedCount += 1;
      const base = res.usedHint ? 0.7 : 1.0;
      points += Math.max(0.4, Math.min(1.1, base + qualityBonus + commBonus));
    }
  }

  const timeFactor =
    totalTimeMinutes > session.durationMinutes
      ? Math.max(
          0.8,
          1 -
            (totalTimeMinutes - session.durationMinutes) / (session.durationMinutes * 2),
        )
      : 1;

  const overallScore =
    totalCount > 0 ? clampPercent((points / totalCount) * 100 * timeFactor) : 0;

  return {
    overallScore,
    solvedCount,
    totalCount,
    usedHintsCount,
    totalTimeMinutes,
    avgCodeQuality:
      codeQualityCount > 0
        ? Math.round((codeQualitySum / codeQualityCount) * 10) / 10
        : null,
    avgCommunication: commCount > 0 ? Math.round((commSum / commCount) * 10) / 10 : null,
    passed: overallScore >= 70,
  };
}
