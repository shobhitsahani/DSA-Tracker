import { z } from "zod";

import {
  dsaCurriculum,
  dsaProblemById,
  dsaProblemBySlug,
  dsaTopicById,
  dsaTopicBySlug,
  type DSALessonSections,
  type DSAPhase,
  type DSAProblem,
  type DSATopic,
} from "@/content/dsa";
import {
  calculateOverallProgress,
  calculatePhaseProgress,
  calculateTopicProgress,
  getProblemProgress,
  isProblemSolved,
  type DSAOverallProgressSummary,
  type DSAPhaseProgressSummary,
  type DSATopicProgressSummary,
} from "@/lib/dsa/progress";
import { RoadmapError } from "@/lib/errors";
import type { Clock, MCPRuntimeConfig } from "@/mcp/runtime";
import type { DSASnapshot } from "@/types/dsa";

export interface MCPToolDeps {
  clock: Clock;
  config: MCPRuntimeConfig;
}

export const mcpErrorCodeSchema = z.enum([
  "INVALID_INPUT",
  "NOT_FOUND",
  "CONFLICT",
  "SANDBOX_NOT_CONFIGURED",
  "SANDBOX_FAILED",
  "STORE_ERROR",
]);
export type MCPErrorCode = z.infer<typeof mcpErrorCodeSchema>;

export const mcpMetaSchema = z.object({
  ownerId: z.string(),
  storeMode: z.enum(["postgres", "local-override", "local-user"]),
  timezone: z.string(),
  today: z.string(),
  now: z.string(),
});
export type MCPMeta = z.infer<typeof mcpMetaSchema>;

export const mcpLinksSchema = z.object({
  dashboard: z.string(),
  roadmap: z.string(),
  topics: z.string(),
  practice: z.string(),
  revision: z.string(),
  problem: z.string().optional(),
  phase: z.string().optional(),
  topic: z.string().optional(),
});
export type MCPLinks = z.infer<typeof mcpLinksSchema>;

export interface TopicSuggestion {
  id: string;
  title: string;
  phaseOrder: number;
  topicOrder: number;
  phaseId: string;
}

export type ResolveTopicResult =
  | { ok: true; topic: DSATopic; phase: DSAPhase }
  | { ok: false; suggestions: TopicSuggestion[] };

export interface ProblemSuggestion {
  id: number;
  slug: string;
  title: string;
  difficulty: string;
  phaseOrder: number;
}

export type ResolveProblemResult =
  | { ok: true; problem: DSAProblem }
  | { ok: false; suggestions: ProblemSuggestion[] };

export interface DerivedTopicRef {
  phaseId: string;
  phaseOrder: number;
  phaseTitle: string;
  topicId: string;
  topicTitle: string;
  topicOrder: number;
  lessonId: string;
  lessonCompleted: boolean;
  phaseProgress: DSAPhaseProgressSummary;
  topicProgress: DSATopicProgressSummary;
}

export interface DerivedStudyProgress {
  overall: DSAOverallProgressSummary;
  completedCurriculum: boolean;
  recommendedAction: "study_lesson" | "solve_problem" | "review_or_mock";
  current: DerivedTopicRef | null;
  next: DerivedTopicRef | null;
  upcoming: DerivedTopicRef[];
  nextProblems: DSAProblem[];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  const normalized = normalizeText(value);
  return normalized ? normalized.split(/\s+/) : [];
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j] ?? 0;
    }
  }
  return prev[b.length] ?? 0;
}

function scoreFuzzyMatch(query: string, candidateTitle: string, candidateId: string): number {
  const qNorm = normalizeText(query);
  const tNorm = normalizeText(candidateTitle);
  const idNorm = candidateId.toLowerCase();

  if (!qNorm) return 0;
  if (tNorm === qNorm || idNorm === query.trim().toLowerCase()) return 100;
  if (tNorm.startsWith(qNorm)) return 85;
  if (tNorm.includes(qNorm)) return 70;
  if (idNorm.includes(qNorm.replace(/\s+/g, "-"))) return 60;

  const qTokens = tokenize(qNorm);
  const tTokens = tokenize(tNorm);
  if (qTokens.length > 0 && tTokens.length > 0) {
    let matched = 0;
    for (const qt of qTokens) {
      if (tTokens.some((tt) => tt === qt || tt.includes(qt) || qt.includes(tt))) {
        matched += 1;
      }
    }
    const tokenScore = Math.round((matched / qTokens.length) * 55);
    if (tokenScore > 0) return tokenScore;
  }

  const maxLen = Math.max(qNorm.length, tNorm.length);
  if (maxLen === 0) return 0;
  const dist = levenshtein(qNorm, tNorm);
  const sim = Math.round((1 - dist / maxLen) * 45);
  return sim >= 20 ? sim : 0;
}

function findPhaseForTopic(topic: DSATopic): DSAPhase | undefined {
  return dsaCurriculum.phases.find((p) => p.id === topic.phaseId);
}

/**
 * Resolves a topic by exact ID, slug, topic number (e.g. "7.1"), or fuzzy title.
 */
export function resolveTopic(input: string): ResolveTopicResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, suggestions: [] };
  }

  const byId = dsaTopicById.get(trimmed);
  if (byId) {
    const phase = findPhaseForTopic(byId);
    if (phase) return { ok: true, topic: byId, phase };
  }

  const bySlug = dsaTopicBySlug.get(trimmed.toLowerCase());
  if (bySlug) {
    const phase = findPhaseForTopic(bySlug);
    if (phase) return { ok: true, topic: bySlug, phase };
  }

  const numMatch = /^(\d+)[.-](\d+)$/.exec(trimmed);
  if (numMatch) {
    const phaseOrder = Number(numMatch[1]);
    const topicOrder = Number(numMatch[2]);
    const phase = dsaCurriculum.phases.find((p) => p.order === phaseOrder);
    const topic = phase?.topics.find((t) => t.order === topicOrder);
    if (phase && topic) {
      return { ok: true, topic, phase };
    }
  }

  const lower = trimmed.toLowerCase();
  for (const phase of dsaCurriculum.phases) {
    for (const topic of phase.topics) {
      if (topic.title.toLowerCase() === lower) {
        return { ok: true, topic, phase };
      }
    }
  }

  const scored = dsaCurriculum.phases
    .flatMap((phase) =>
      phase.topics.map((topic) => ({
        topic,
        phase,
        score: scoreFuzzyMatch(trimmed, topic.title, topic.id),
      })),
    )
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.phase.order - b.phase.order || a.topic.order - b.topic.order);

  const best = scored[0];
  const second = scored[1];
  if (best && best.score >= 70 && (!second || best.score - second.score >= 15)) {
    return { ok: true, topic: best.topic, phase: best.phase };
  }

  return {
    ok: false,
    suggestions: scored.slice(0, 5).map(({ topic, phase }) => ({
      id: topic.id,
      title: topic.title,
      phaseOrder: phase.order,
      topicOrder: topic.order,
      phaseId: phase.id,
    })),
  };
}

/**
 * Resolves a problem by numeric ID (1..180), slug, or fuzzy title.
 */
export function resolveProblem(input: string | number): ResolveProblemResult {
  if (typeof input === "number") {
    if (Number.isInteger(input)) {
      const found = dsaProblemById.get(input);
      if (found) return { ok: true, problem: found };
    }
    return { ok: false, suggestions: [] };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, suggestions: [] };
  }

  const idMatch = /^#?(\d+)$/.exec(trimmed);
  if (idMatch) {
    const id = Number(idMatch[1]);
    const found = dsaProblemById.get(id);
    if (found) return { ok: true, problem: found };
    return { ok: false, suggestions: [] };
  }

  const bySlug = dsaProblemBySlug.get(trimmed.toLowerCase());
  if (bySlug) {
    return { ok: true, problem: bySlug };
  }

  const lower = trimmed.toLowerCase();
  const exactTitle = dsaCurriculum.problems.find((p) => p.title.toLowerCase() === lower);
  if (exactTitle) {
    return { ok: true, problem: exactTitle };
  }

  const scored = dsaCurriculum.problems
    .map((problem) => ({
      problem,
      score: scoreFuzzyMatch(trimmed, problem.title, problem.slug),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.problem.id - b.problem.id);

  const best = scored[0];
  const second = scored[1];
  if (best && best.score >= 70 && (!second || best.score - second.score >= 15)) {
    return { ok: true, problem: best.problem };
  }

  return {
    ok: false,
    suggestions: scored.slice(0, 5).map(({ problem }) => ({
      id: problem.id,
      slug: problem.slug,
      title: problem.title,
      difficulty: problem.difficulty,
      phaseOrder: problem.phaseOrder,
    })),
  };
}

/**
 * Redacts configured secret env values and common secret patterns from tool messages.
 */
export function redactSecrets(msg: string): string {
  let result = msg;
  const secrets = [process.env.E2B_API_KEY, process.env.DATABASE_URL];
  for (const secret of secrets) {
    const trimmed = secret?.trim();
    if (trimmed) {
      result = result.split(trimmed).join("[REDACTED]");
    }
  }
  result = result.replace(/e2b_[A-Za-z0-9_-]{8,}/g, "[REDACTED]");
  result = result.replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "[REDACTED]");
  return result;
}

/**
 * Caps tool response text at `maxChars` (default 25,000) with a clear truncation marker.
 */
export function capResponseText(text: string, maxChars = 25_000): string {
  if (maxChars <= 0) return "";
  if (text.length <= maxChars) return text;
  const suffix = "\n... [truncated]";
  if (maxChars <= suffix.length) {
    return text.slice(0, maxChars);
  }
  return text.slice(0, maxChars - suffix.length) + suffix;
}

export function buildMeta(deps: MCPToolDeps): MCPMeta {
  return {
    ownerId: deps.config.ownerId,
    storeMode: deps.config.storeMode,
    timezone: deps.clock.timezone,
    today: deps.clock.todayKey(),
    now: deps.clock.now().toISOString(),
  };
}

export function buildLinks(
  baseUrl: string,
  target?: { problemId?: number; phaseOrder?: number; topicId?: string },
): MCPLinks {
  const base = baseUrl.replace(/\/+$/, "");
  const links: MCPLinks = {
    dashboard: `${base}/dsa/dashboard`,
    roadmap: `${base}/dsa/roadmap`,
    topics: `${base}/dsa/topics`,
    practice: `${base}/dsa/practice`,
    revision: `${base}/dsa/revision`,
  };
  if (target?.problemId !== undefined) {
    links.problem = `${base}/dsa/practice?problem=${target.problemId}`;
  }
  if (target?.phaseOrder !== undefined) {
    links.phase = `${base}/dsa/roadmap?phase=${target.phaseOrder}`;
  }
  if (target?.topicId) {
    links.topic = `${base}/dsa/topics?topic=${encodeURIComponent(target.topicId)}`;
  }
  return links;
}

export function toolSuccess<T extends Record<string, unknown>>(
  text: string,
  structuredContent: T,
  maxChars = 25_000,
) {
  return {
    content: [{ type: "text" as const, text: capResponseText(redactSecrets(text), maxChars) }],
    structuredContent,
  };
}

export function toolError(
  code: MCPErrorCode,
  message: string,
  hint?: string,
  suggestions?: Array<Record<string, unknown> | TopicSuggestion | ProblemSuggestion>,
) {
  const safeMessage = redactSecrets(message);
  const safeHint = hint ? redactSecrets(hint) : undefined;
  const lines = [`[${code}] ${safeMessage}`];
  if (safeHint) {
    lines.push(`Hint: ${safeHint}`);
  }
  if (suggestions && suggestions.length > 0) {
    const preview = suggestions
      .slice(0, 5)
      .map((s) => {
        if ("slug" in s && "id" in s) return `#${String(s.id)} ${String(s.title)} (${String(s.slug)})`;
        if ("phaseOrder" in s && "topicOrder" in s) {
          return `${String(s.phaseOrder)}.${String(s.topicOrder)} ${String(s.title)} (${String(s.id)})`;
        }
        return JSON.stringify(s);
      })
      .join("; ");
    lines.push(`Suggestions: ${preview}`);
  }

  return {
    isError: true as const,
    content: [{ type: "text" as const, text: capResponseText(lines.join("\n"), 4_000) }],
    structuredContent: {
      error: {
        code,
        message: safeMessage,
        ...(safeHint ? { hint: safeHint } : {}),
        ...(suggestions && suggestions.length > 0 ? { suggestions } : {}),
      },
    },
  };
}

export function mapServiceError(error: unknown) {
  if (error instanceof RoadmapError) {
    if (error.code === "CONFLICT") {
      return toolError("CONFLICT", error.message, "Re-read the latest state and retry.");
    }
    if (error.code === "NOT_FOUND" || error.status === 404) {
      return toolError("NOT_FOUND", error.message);
    }
    if (error.status === 400 || error.code === "INVALID_PROBLEM_ID") {
      return toolError("INVALID_INPUT", error.message);
    }
    return toolError("STORE_ERROR", error.message);
  }
  const message = error instanceof Error ? error.message : String(error);
  return toolError("STORE_ERROR", message);
}

/**
 * Derives Current, Next, and Upcoming topics from `dsaCurriculum.phases` using `lib/dsa/progress.ts`.
 */
export function deriveStudyProgress(snapshot: DSASnapshot): DerivedStudyProgress {
  const overall = calculateOverallProgress(dsaCurriculum, snapshot);
  const orderedPhases = [...dsaCurriculum.phases].sort((a, b) => a.order - b.order);

  const flattened: DerivedTopicRef[] = [];
  for (const phase of orderedPhases) {
    const phaseProgress = calculatePhaseProgress(phase, dsaCurriculum.problems, snapshot);
    const orderedTopics = [...phase.topics].sort((a, b) => a.order - b.order);
    for (const topic of orderedTopics) {
      const topicProgress = calculateTopicProgress(topic, phase, dsaCurriculum.problems, snapshot);
      flattened.push({
        phaseId: phase.id,
        phaseOrder: phase.order,
        phaseTitle: phase.title,
        topicId: topic.id,
        topicTitle: topic.title,
        topicOrder: topic.order,
        lessonId: phase.lesson.id,
        lessonCompleted: phaseProgress.lessonCompleted,
        phaseProgress,
        topicProgress,
      });
    }
  }

  let currentIdx = -1;
  let recommendedAction: DerivedStudyProgress["recommendedAction"] = "review_or_mock";

  for (let i = 0; i < flattened.length; i += 1) {
    const entry = flattened[i]!;
    if (entry.phaseProgress.percent >= 100) continue;

    if (!entry.lessonCompleted) {
      currentIdx = i;
      recommendedAction = "study_lesson";
      break;
    }

    if (entry.topicProgress.percent < 100) {
      currentIdx = i;
      recommendedAction = "solve_problem";
      break;
    }
  }

  // Fallback if a phase has <100% progress but all its topics reported 100%
  if (currentIdx === -1) {
    const fallbackIdx = flattened.findIndex((entry) => entry.phaseProgress.percent < 100);
    if (fallbackIdx !== -1) {
      currentIdx = fallbackIdx;
      recommendedAction = flattened[fallbackIdx]!.lessonCompleted
        ? "solve_problem"
        : "study_lesson";
    }
  }

  if (currentIdx === -1) {
    return {
      overall,
      completedCurriculum: true,
      recommendedAction: "review_or_mock",
      current: null,
      next: null,
      upcoming: [],
      nextProblems: [],
    };
  }

  const current = flattened[currentIdx] ?? null;
  const next = flattened[currentIdx + 1] ?? null;
  const upcoming = flattened.slice(currentIdx + 2, currentIdx + 5);

  const currentPhase = current
    ? orderedPhases.find((p) => p.id === current.phaseId)
    : undefined;
  const nextProblems: DSAProblem[] = [];
  if (currentPhase) {
    for (const pid of currentPhase.problemIds) {
      const problem = dsaProblemById.get(pid);
      if (!problem) continue;
      const progress = getProblemProgress(snapshot, problem.id);
      if (!isProblemSolved(progress.status)) {
        nextProblems.push(problem);
        if (nextProblems.length >= 3) break;
      }
    }
  }

  return {
    overall,
    completedCurriculum: false,
    recommendedAction,
    current,
    next,
    upcoming,
    nextProblems,
  };
}

export const LESSON_SECTION_KEYS = [
  "overview",
  "prerequisites",
  "whenToUse",
  "whenNotToUse",
  "coreInvariants",
  "visualWalkthrough",
  "pythonTemplate",
  "templateAnnotations",
  "complexityAnalysis",
  "variants",
  "edgeCases",
  "commonMistakes",
  "interviewTips",
  "practiceBridge",
  "summaryTakeaways",
] as const satisfies ReadonlyArray<keyof DSALessonSections>;

export function measureLessonSectionChars(
  sections: DSALessonSections,
  key: keyof DSALessonSections,
): number {
  const value = sections[key];
  if (typeof value === "string") return value.length;
  return JSON.stringify(value).length;
}
