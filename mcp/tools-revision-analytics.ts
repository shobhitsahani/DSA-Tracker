import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { dsaCurriculum, getDSAProblemById, getDSAProblemBySlug } from "@/content/dsa";
import type { DSAProblem } from "@/content/dsa/schema";
import {
  calculateOverallProgress,
  getProblemProgress,
  isProblemSolved,
} from "@/lib/dsa/progress";
import {
  calculateDSAReadiness,
  DSA_READINESS_CATEGORIES,
} from "@/lib/dsa/readiness";
import { buildRevisionQueue } from "@/lib/dsa/revision";
import {
  executeSandboxCode,
  SANDBOX_TIMEOUT_MS,
  SandboxConfigError,
} from "@/lib/dsa/sandbox-runner";
import {
  buildSandboxRunnerScript,
  getProblemSandboxConfig,
} from "@/lib/dsa/sandbox-tests";
import {
  getDSASnapshotForOwner,
  logDSAProblemAttempt,
  logDSARevisionAttempt,
} from "@/lib/dsa/service";
import { buildDSATimeline } from "@/lib/dsa/timeline";
import { RoadmapError } from "@/lib/errors";
import type { Clock, DSAStoreMode, MCPRuntimeConfig } from "@/mcp/runtime";
import {
  revisionOutcomeSchema,
  sandboxExecuteModeSchema,
  sandboxLanguageSchema,
  type DSASnapshot,
} from "@/types/dsa";

export interface MCPToolDeps {
  clock: Clock;
  config: MCPRuntimeConfig;
  ownerId?: string;
}

type ErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "CONFLICT"
  | "SANDBOX_NOT_CONFIGURED"
  | "SANDBOX_FAILED"
  | "STORE_ERROR";

const MAX_RESPONSE_CHARS = 25_000;
const MAX_CODE_BYTES = 51_200;
const MAX_STREAM_CHARS = 4_000;
const MAX_TEST_FIELD_CHARS = 500;

const metaSchema = z.strictObject({
  storeMode: z.enum(["postgres", "local-override", "local-user"]),
  asOf: z.string(),
  timezone: z.string(),
});

const linksSchema = z.record(z.string(), z.string());

function buildMeta(deps: MCPToolDeps): {
  storeMode: DSAStoreMode;
  asOf: string;
  timezone: string;
} {
  return {
    storeMode: deps.config.storeMode,
    asOf: deps.clock.now().toISOString(),
    timezone: deps.clock.timezone,
  };
}

function buildLinks(baseUrl: string, problemSlug?: string): Record<string, string> {
  const base = baseUrl.replace(/\/+$/, "");
  const links: Record<string, string> = {
    dashboard: `${base}/dsa`,
    revision: `${base}/dsa/revision`,
    analytics: `${base}/dsa/analytics`,
  };
  if (problemSlug) {
    links.problem = `${base}/dsa/problems/${problemSlug}`;
  }
  return links;
}

function redactSecrets(text: string): string {
  let result = text;
  const secrets = [process.env.E2B_API_KEY, process.env.DATABASE_URL].filter(
    (s): s is string => Boolean(s && s.trim().length > 0),
  );
  for (const secret of secrets) {
    result = result.split(secret).join("[REDACTED]");
  }
  result = result
    .replace(/postgres(?:ql)?:\/\/[^\s"'`]+/gi, "[REDACTED_DATABASE_URL]")
    .replace(/\be2b_[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_E2B_KEY]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]");
  return result;
}

function capText(text: string, maxChars = MAX_RESPONSE_CHARS): string {
  const clean = redactSecrets(text);
  const lines = clean.split(/\r?\n/).slice(0, 15).join("\n");
  if (lines.length <= maxChars) return lines;
  return `${lines.slice(0, Math.max(0, maxChars - 16))}\n...[truncated]`;
}

function truncateField(value: string, maxChars: number): string {
  const clean = redactSecrets(value);
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(0, maxChars - 14))}...[truncated]`;
}

function toolSuccess<T extends Record<string, unknown>>(text: string, structuredContent: T) {
  return {
    content: [{ type: "text" as const, text: capText(text) }],
    structuredContent,
  };
}

function toolError(
  deps: MCPToolDeps,
  code: ErrorCode,
  message: string,
  hint?: string,
  suggestions?: string[],
) {
  const cleanMsg = redactSecrets(message);
  const lines = [`[${code}] ${cleanMsg}`];
  if (hint) lines.push(`Hint: ${redactSecrets(hint)}`);
  if (suggestions && suggestions.length > 0) {
    lines.push(`Suggestions: ${suggestions.join(", ")}`);
  }
  return {
    isError: true as const,
    content: [{ type: "text" as const, text: capText(lines.join("\n")) }],
    structuredContent: {
      error: {
        code,
        message: cleanMsg,
        ...(hint ? { hint: redactSecrets(hint) } : {}),
        ...(suggestions && suggestions.length > 0 ? { suggestions } : {}),
      },
      meta: buildMeta(deps),
    },
  };
}

function mapCaughtError(deps: MCPToolDeps, error: unknown, fallbackCode: ErrorCode = "STORE_ERROR") {
  if (error instanceof SandboxConfigError) {
    return toolError(deps, "SANDBOX_NOT_CONFIGURED", error.message, "Set E2B_API_KEY in .env.local or server env.");
  }
  if (error instanceof RoadmapError) {
    const code: ErrorCode =
      error.code === "NOT_FOUND"
        ? "NOT_FOUND"
        : error.code === "CONFLICT"
          ? "CONFLICT"
          : error.code === "SANDBOX_NOT_CONFIGURED"
            ? "SANDBOX_NOT_CONFIGURED"
            : error.code === "INVALID_PROBLEM_ID" || error.status === 400
              ? "INVALID_INPUT"
              : fallbackCode;
    return toolError(deps, code, error.message);
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (/conflict|expectedUpdatedAt|stale/i.test(msg)) {
    return toolError(deps, "CONFLICT", msg);
  }
  return toolError(deps, fallbackCode, msg);
}

function resolveProblemInput(
  input: number | string,
): { problem: DSAProblem } | { suggestions: string[] } {
  if (typeof input === "number") {
    const found = getDSAProblemById(input);
    if (found) return { problem: found };
    return { suggestions: [] };
  }

  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) {
    const byNum = getDSAProblemById(Number(trimmed));
    if (byNum) return { problem: byNum };
  }

  const normalized = trimmed.toLowerCase();
  const bySlug = getDSAProblemBySlug(normalized);
  if (bySlug) return { problem: bySlug };

  const exactTitle = dsaCurriculum.problems.find(
    (p) => p.title.toLowerCase() === normalized,
  );
  if (exactTitle) return { problem: exactTitle };

  const partial = dsaCurriculum.problems.filter(
    (p) =>
      p.title.toLowerCase().includes(normalized) ||
      p.slug.includes(normalized),
  );
  if (partial.length === 1 && partial[0]) {
    return { problem: partial[0] };
  }

  return {
    suggestions: partial.slice(0, 5).map((p) => `${p.id}: ${p.title} (${p.slug})`),
  };
}

function getOwnerId(deps: MCPToolDeps): string {
  return deps.ownerId ?? deps.config.ownerId;
}

const revisionItemSchema = z.strictObject({
  problemId: z.number().int(),
  slug: z.string(),
  title: z.string(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  phaseOrder: z.number().int(),
  pattern: z.string(),
  status: z.enum(["unseen", "attempted", "solved_with_help", "solved_clean", "mastered"]),
  nextReviewAt: z.string().nullable(),
  lastReviewedAt: z.string().nullable(),
  intervalDays: z.number().int(),
  repetitionCount: z.number().int(),
  revisionCount: z.number().int(),
  easeFactor: z.number(),
  daysOverdue: z.number().int(),
});

const problemRefSchema = z.strictObject({
  problemId: z.number().int(),
  slug: z.string(),
  title: z.string(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  phaseOrder: z.number().int(),
  pattern: z.string(),
  status: z.enum(["unseen", "attempted", "solved_with_help", "solved_clean", "mastered"]),
  nextReviewAt: z.string().nullable(),
});

function toRevisionItem(
  problem: DSAProblem,
  snapshot: DSASnapshot,
  daysOverdue: number,
) {
  const p = getProblemProgress(snapshot, problem.id);
  return {
    problemId: problem.id,
    slug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    phaseOrder: problem.phaseOrder,
    pattern: problem.pattern,
    status: p.status,
    nextReviewAt: p.nextReviewAt,
    lastReviewedAt: p.lastReviewedAt,
    intervalDays: p.intervalDays,
    repetitionCount: p.repetitionCount,
    revisionCount: p.revisionCount,
    easeFactor: p.easeFactor,
    daysOverdue,
  };
}

function toProblemRef(problem: DSAProblem, snapshot: DSASnapshot) {
  const p = getProblemProgress(snapshot, problem.id);
  return {
    problemId: problem.id,
    slug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    phaseOrder: problem.phaseOrder,
    pattern: problem.pattern,
    status: p.status,
    nextReviewAt: p.nextReviewAt,
  };
}

export function registerRevisionAnalyticsTools(
  server: McpServer,
  getDeps: () => MCPToolDeps,
): void {
  // 7. dsa_get_revision_queue
  server.registerTool(
    "dsa_get_revision_queue",
    {
      title: "Get DSA Revision Queue",
      description:
        "Use when checking spaced-repetition review buckets (dueToday, overdue, upcoming, completedCount) and problem groups (repeatedlyFailed, solvedWithHints, solvedWithoutHints). Don't use for recording a review (use dsa_record_revision) or searching the full catalog (use dsa_search_problems).",
      inputSchema: z.strictObject({
        bucket: z
          .enum(["all", "overdue", "due", "upcoming", "completed"])
          .default("all"),
        limit: z.number().int().min(1).max(100).default(25),
      }),
      outputSchema: z.strictObject({
        counts: z.strictObject({
          overdue: z.number().int(),
          dueToday: z.number().int(),
          upcoming: z.number().int(),
          completedCount: z.number().int(),
          totalPending: z.number().int(),
          repeatedlyFailed: z.number().int(),
          solvedWithHints: z.number().int(),
          solvedWithoutHints: z.number().int(),
        }),
        dueToday: z.array(revisionItemSchema),
        overdue: z.array(revisionItemSchema),
        upcoming: z.array(revisionItemSchema),
        completedCount: z.number().int(),
        repeatedlyFailed: z.array(
          z.strictObject({
            problemId: z.number().int(),
            slug: z.string(),
            title: z.string(),
            difficulty: z.enum(["Easy", "Medium", "Hard"]),
            status: z.enum(["unseen", "attempted", "solved_with_help", "solved_clean", "mastered"]),
            againCount: z.number().int(),
            failedAttemptCount: z.number().int(),
          }),
        ),
        solvedWithHints: z.array(problemRefSchema),
        solvedWithoutHints: z.array(problemRefSchema),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        const now = deps.clock.now();
        const snapshot = await getDSASnapshotForOwner(getOwnerId(deps));
        const queue = buildRevisionQueue(dsaCurriculum.problems, snapshot, now);

        const againCounts = new Map<number, number>();
        for (const rev of snapshot.revisionAttempts) {
          if (rev.outcome === "again") {
            againCounts.set(rev.problemId, (againCounts.get(rev.problemId) ?? 0) + 1);
          }
        }
        const failedAttemptCounts = new Map<number, number>();
        for (const att of snapshot.problemAttempts) {
          if (!att.passedAllTests) {
            failedAttemptCounts.set(
              att.problemId,
              (failedAttemptCounts.get(att.problemId) ?? 0) + 1,
            );
          }
        }

        const repeatedlyFailedAll = dsaCurriculum.problems
          .map((problem) => {
            const prog = getProblemProgress(snapshot, problem.id);
            const againCount = againCounts.get(problem.id) ?? 0;
            const failedAttemptCount = failedAttemptCounts.get(problem.id) ?? 0;
            const isRepeatedlyFailed =
              againCount >= 2 ||
              failedAttemptCount >= 2 ||
              (prog.revisionCount > 0 && prog.repetitionCount === 0);
            if (!isRepeatedlyFailed) return null;
            return {
              problemId: problem.id,
              slug: problem.slug,
              title: problem.title,
              difficulty: problem.difficulty,
              status: prog.status,
              againCount,
              failedAttemptCount,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .sort(
            (a, b) =>
              b.againCount + b.failedAttemptCount - (a.againCount + a.failedAttemptCount),
          );

        const solvedWithHintsAll = dsaCurriculum.problems
          .filter((p) => getProblemProgress(snapshot, p.id).status === "solved_with_help")
          .map((p) => toProblemRef(p, snapshot));

        const solvedWithoutHintsAll = dsaCurriculum.problems
          .filter((p) => {
            const st = getProblemProgress(snapshot, p.id).status;
            return st === "solved_clean" || st === "mastered";
          })
          .map((p) => toProblemRef(p, snapshot));

        const includeBucket = (name: "overdue" | "due" | "upcoming") =>
          args.bucket === "all" || args.bucket === name;

        const overdue = includeBucket("overdue")
          ? queue.overdue
              .slice(0, args.limit)
              .map((i) => toRevisionItem(i.problem, snapshot, i.daysOverdue))
          : [];
        const dueToday = includeBucket("due")
          ? queue.due
              .slice(0, args.limit)
              .map((i) => toRevisionItem(i.problem, snapshot, i.daysOverdue))
          : [];
        const upcoming = includeBucket("upcoming")
          ? queue.upcoming
              .slice(0, args.limit)
              .map((i) => toRevisionItem(i.problem, snapshot, i.daysOverdue))
          : [];

        const counts = {
          overdue: queue.overdue.length,
          dueToday: queue.due.length,
          upcoming: queue.upcoming.length,
          completedCount: queue.completed.length,
          totalPending: queue.totalPending,
          repeatedlyFailed: repeatedlyFailedAll.length,
          solvedWithHints: solvedWithHintsAll.length,
          solvedWithoutHints: solvedWithoutHintsAll.length,
        };

        const text = [
          `Revision Queue: ${counts.totalPending} pending (${counts.overdue} overdue, ${counts.dueToday} due today), ${counts.upcoming} upcoming, ${counts.completedCount} completed.`,
          `Repeatedly failed: ${counts.repeatedlyFailed} | Solved with hints: ${counts.solvedWithHints} | Clean/Mastered: ${counts.solvedWithoutHints}`,
        ].join("\n");

        return toolSuccess(text, {
          counts,
          dueToday,
          overdue,
          upcoming,
          completedCount: counts.completedCount,
          repeatedlyFailed: repeatedlyFailedAll.slice(0, args.limit),
          solvedWithHints: solvedWithHintsAll.slice(0, args.limit),
          solvedWithoutHints: solvedWithoutHintsAll.slice(0, args.limit),
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 8. dsa_record_revision
  server.registerTool(
    "dsa_record_revision",
    {
      title: "Record DSA Revision",
      description:
        "Use when recording a spaced-repetition review outcome (again, hard, good, easy) for a previously solved or scheduled DSA problem. Don't use for first-time attempts (use dsa_update_problem) or reading the queue (use dsa_get_revision_queue).",
      inputSchema: z.strictObject({
        problem: z.union([z.number().int().min(1).max(180), z.string().min(1)]),
        outcome: revisionOutcomeSchema,
        durationMinutes: z.number().int().min(0).max(480).default(15),
        confidenceScore: z.number().int().min(1).max(5).default(3),
        notes: z.string().max(10_000).optional(),
        dryRun: z.boolean().default(false),
        expectedUpdatedAt: z.string().optional(),
      }),
      outputSchema: z.strictObject({
        applied: z.boolean(),
        dryRun: z.boolean(),
        problemId: z.number().int(),
        slug: z.string(),
        title: z.string(),
        outcome: revisionOutcomeSchema,
        solvedCountChanged: z.literal(false),
        changes: z.strictObject({
          status: z.strictObject({ before: z.string(), after: z.string() }),
          intervalDays: z.strictObject({ before: z.number().int(), after: z.number().int() }),
          repetitionCount: z.strictObject({ before: z.number().int(), after: z.number().int() }),
          easeFactor: z.strictObject({ before: z.number(), after: z.number() }),
          nextReviewAt: z.strictObject({
            before: z.string().nullable(),
            after: z.string(),
          }),
          revisionCount: z.strictObject({ before: z.number().int(), after: z.number().int() }),
        }),
        updatedAt: z.string(),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        const resolved = resolveProblemInput(args.problem);
        if (!("problem" in resolved)) {
          return toolError(
            deps,
            "NOT_FOUND",
            `Problem "${String(args.problem)}" not found.`,
            "Provide a numeric ID (1-180), slug, or exact title.",
            resolved.suggestions,
          );
        }
        const problem = resolved.problem;
        const ownerId = getOwnerId(deps);
        const now = deps.clock.now();
        const current = await getDSASnapshotForOwner(ownerId);
        const existing = current.problems[String(problem.id)];

        if (!existing || existing.status === "unseen") {
          return toolError(
            deps,
            "NOT_FOUND",
            `Problem ${problem.id} (${problem.title}) has never been solved or scheduled for revision.`,
            "Log a solved attempt first using dsa_update_problem.",
          );
        }
        if (!isProblemSolved(existing.status) && !existing.nextReviewAt) {
          return toolError(
            deps,
            "CONFLICT",
            `Problem ${problem.id} (${problem.title}) is in "${existing.status}" status and not scheduled for revision.`,
            "Solve the problem first before recording a spaced-repetition review.",
          );
        }

        const { applyRevisionAttempt } = await import("@/lib/dsa/revision");
        const simulated = applyRevisionAttempt(current, {
          id: "dry-run-preview",
          problemId: problem.id,
          outcome: args.outcome,
          durationMinutes: args.durationMinutes,
          confidenceScore: args.confidenceScore,
          notes: args.notes,
          now,
        });
        const afterProg = getProblemProgress(simulated, problem.id);

        const changes = {
          status: { before: existing.status, after: afterProg.status },
          intervalDays: { before: existing.intervalDays, after: afterProg.intervalDays },
          repetitionCount: {
            before: existing.repetitionCount,
            after: afterProg.repetitionCount,
          },
          easeFactor: { before: existing.easeFactor, after: afterProg.easeFactor },
          nextReviewAt: {
            before: existing.nextReviewAt,
            after: afterProg.nextReviewAt ?? now.toISOString(),
          },
          revisionCount: { before: existing.revisionCount, after: afterProg.revisionCount },
        };

        if (args.dryRun) {
          return toolSuccess(
            `[dryRun] Revision preview for #${problem.id} ${problem.title} (${args.outcome}): next review in ${afterProg.intervalDays}d (${changes.nextReviewAt.after}).`,
            {
              applied: false,
              dryRun: true,
              problemId: problem.id,
              slug: problem.slug,
              title: problem.title,
              outcome: args.outcome,
              solvedCountChanged: false,
              changes,
              updatedAt: current.updatedAt,
              links: buildLinks(deps.config.webBaseUrl, problem.slug),
              meta: buildMeta(deps),
            },
          );
        }

        const nextSnapshot = await logDSARevisionAttempt(
          {
            problemId: problem.id,
            outcome: args.outcome,
            durationMinutes: args.durationMinutes,
            confidenceScore: args.confidenceScore,
            notes: args.notes,
            now,
          },
          { ownerId, now, expectedUpdatedAt: args.expectedUpdatedAt },
        );
        const persisted = getProblemProgress(nextSnapshot, problem.id);

        return toolSuccess(
          `Recorded "${args.outcome}" revision for #${problem.id} ${problem.title}. Next review in ${persisted.intervalDays}d (${persisted.nextReviewAt ?? ""}).`,
          {
            applied: true,
            dryRun: false,
            problemId: problem.id,
            slug: problem.slug,
            title: problem.title,
            outcome: args.outcome,
            solvedCountChanged: false,
            changes: {
              ...changes,
              status: { before: existing.status, after: persisted.status },
              intervalDays: { before: existing.intervalDays, after: persisted.intervalDays },
              repetitionCount: {
                before: existing.repetitionCount,
                after: persisted.repetitionCount,
              },
              easeFactor: { before: existing.easeFactor, after: persisted.easeFactor },
              nextReviewAt: {
                before: existing.nextReviewAt,
                after: persisted.nextReviewAt ?? now.toISOString(),
              },
              revisionCount: {
                before: existing.revisionCount,
                after: persisted.revisionCount,
              },
            },
            updatedAt: nextSnapshot.updatedAt,
            links: buildLinks(deps.config.webBaseUrl, problem.slug),
            meta: buildMeta(deps),
          },
        );
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 9. dsa_get_readiness
  server.registerTool(
    "dsa_get_readiness",
    {
      title: "Get DSA Interview Readiness",
      description:
        "Use when evaluating overall interview readiness (0-100), 5 weighted components, 13 topic categories, 7 milestones, and weak areas with up to 3 recommended problems each. Don't use for timeline pacing (use dsa_get_timeline) or daily study planning (use dsa_get_daily_plan).",
      inputSchema: z.strictObject({
        maxRecommendationsPerWeakArea: z.number().int().min(1).max(3).default(3),
      }),
      outputSchema: z.strictObject({
        overallScore: z.number(),
        band: z.enum(["early", "building", "interview_ready", "strong"]),
        breakdown: z.strictObject({
          independentSolveScore: z.number(),
          revisionSuccessScore: z.number(),
          topicCoverageScore: z.number(),
          difficultyBalanceScore: z.number(),
          mockPerformanceScore: z.number(),
        }),
        categories: z.array(
          z.strictObject({
            id: z.string(),
            label: z.string(),
            totalProblems: z.number().int(),
            solvedProblems: z.number().int(),
            independentProblems: z.number().int(),
            score: z.number(),
            isWeak: z.boolean(),
          }),
        ),
        milestones: z.array(
          z.strictObject({
            id: z.string(),
            title: z.string(),
            description: z.string(),
            achieved: z.boolean(),
            progressPercent: z.number(),
          }),
        ),
        weakAreas: z.array(
          z.strictObject({
            id: z.string(),
            label: z.string(),
            score: z.number(),
            totalProblems: z.number().int(),
            solvedProblems: z.number().int(),
            recommendedProblems: z.array(problemRefSchema).max(3),
          }),
        ),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        const snapshot = await getDSASnapshotForOwner(getOwnerId(deps));
        const report = calculateDSAReadiness(dsaCurriculum, snapshot);
        const categoryMap = new Map(
          DSA_READINESS_CATEGORIES.map((c) => [c.id, c.phaseOrders]),
        );

        const weakAreas = report.weakAreas.map((area) => {
          const phases = new Set(categoryMap.get(area.id) ?? []);
          const candidates = dsaCurriculum.problems
            .filter(
              (p) =>
                phases.has(p.phaseOrder) &&
                !isProblemSolved(getProblemProgress(snapshot, p.id).status),
            )
            .sort((a, b) => {
              if (a.isPremium !== b.isPremium) return a.isPremium ? 1 : -1;
              if (a.phaseOrder !== b.phaseOrder) return a.phaseOrder - b.phaseOrder;
              return a.orderInPhase - b.orderInPhase;
            })
            .slice(0, args.maxRecommendationsPerWeakArea)
            .map((p) => toProblemRef(p, snapshot));

          return {
            id: area.id,
            label: area.label,
            score: area.score,
            totalProblems: area.totalProblems,
            solvedProblems: area.solvedProblems,
            recommendedProblems: candidates,
          };
        });

        const achievedCount = report.milestones.filter((m) => m.achieved).length;
        const text = [
          `Readiness: ${report.overallScore}/100 (${report.band}) | Milestones: ${achievedCount}/${report.milestones.length} | Weak areas: ${weakAreas.length}`,
          `Breakdown: Independent ${report.breakdown.independentSolveScore}%, Revision ${report.breakdown.revisionSuccessScore}%, Coverage ${report.breakdown.topicCoverageScore}%, Difficulty ${report.breakdown.difficultyBalanceScore}%, Mock ${report.breakdown.mockPerformanceScore}%`,
        ].join("\n");

        return toolSuccess(text, {
          overallScore: report.overallScore,
          band: report.band,
          breakdown: report.breakdown,
          categories: report.categories,
          milestones: report.milestones,
          weakAreas,
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 10. dsa_get_timeline
  server.registerTool(
    "dsa_get_timeline",
    {
      title: "Get DSA Study Timeline",
      description:
        "Use when checking planned weeks vs curriculum estimated weeks, daily study time, problem delta, missed targets, and estimated completion date. Don't use for updating study goals (use dsa_update_settings) or readiness scoring (use dsa_get_readiness).",
      inputSchema: z.strictObject({
        startDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
        totalWeeks: z.number().int().min(4).max(52).optional(),
        dailyHours: z.number().min(0.5).max(12).optional(),
        studyDaysPerWeek: z.number().int().min(1).max(7).optional(),
        revisionDaysPerWeek: z.number().int().min(0).max(6).optional(),
        includeWeeklyBreakdown: z.boolean().default(false),
      }),
      outputSchema: z.strictObject({
        status: z.enum(["unset", "not_started", "ahead", "on_track", "behind", "complete"]),
        plannedWeeks: z.number().int(),
        curriculumEstimatedWeeks: z.number().int(),
        dailyMinutesTarget: z.number().int(),
        dailyHours: z.number(),
        weeklyStudyHours: z.number(),
        weeklyRevisionHours: z.number(),
        problemsPerWeek: z.number(),
        expectedProblemsByNow: z.number().int(),
        actualProblemsSolved: z.number().int(),
        totalProblems: z.number().int(),
        deltaProblems: z.number().int(),
        currentWeek: z.number().int().nullable(),
        estimatedCompletionDate: z.string().nullable(),
        missedTargets: z.strictObject({
          behindByProblems: z.number().int(),
          todayProblemsSolved: z.number().int(),
          todayProblemTarget: z.number().int(),
          todayMinutesStudied: z.number().int(),
          todayMinutesTarget: z.number().int(),
          inactiveDaysLast7: z.number().int(),
        }),
        weeklyBreakdown: z
          .array(
            z.strictObject({
              weekNumber: z.number().int(),
              startDate: z.string().nullable(),
              endDate: z.string().nullable(),
              targetCumulativeProblems: z.number().int(),
              targetProblemsThisWeek: z.number().int(),
              studyHours: z.number(),
              revisionHours: z.number(),
              phaseOrders: z.array(z.number().int()),
            }),
          )
          .optional(),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        const now = deps.clock.now();
        const todayKey = deps.clock.todayKey();
        const snapshot = await getDSASnapshotForOwner(getOwnerId(deps));
        const overall = calculateOverallProgress(dsaCurriculum, snapshot);

        const activeDates = Object.keys(snapshot.dailyActivity).sort();
        const inferredStart = args.startDate ?? activeDates[0] ?? null;
        const dailyHours =
          args.dailyHours ??
          Math.max(0.5, Math.round((snapshot.settings.dailyMinutesTarget / 60) * 10) / 10);

        let plannedWeeksOverride = args.totalWeeks;
        if (!plannedWeeksOverride && inferredStart && snapshot.settings.targetDate) {
          const startMs = Date.parse(`${inferredStart}T00:00:00Z`);
          const targetMs = Date.parse(`${snapshot.settings.targetDate}T00:00:00Z`);
          if (Number.isFinite(startMs) && Number.isFinite(targetMs) && targetMs > startMs) {
            const weeks = Math.round((targetMs - startMs) / (7 * 86_400_000));
            plannedWeeksOverride = Math.max(4, Math.min(52, weeks));
          }
        }

        const projection = buildDSATimeline(
          dsaCurriculum,
          snapshot,
          {
            ...(plannedWeeksOverride !== undefined ? { totalWeeks: plannedWeeksOverride } : {}),
            dailyHours,
            ...(args.studyDaysPerWeek !== undefined
              ? { studyDaysPerWeek: args.studyDaysPerWeek }
              : {}),
            ...(args.revisionDaysPerWeek !== undefined
              ? { revisionDaysPerWeek: args.revisionDaysPerWeek }
              : {}),
            startDate: inferredStart,
          },
          now,
        );

        const curriculumEstimatedWeeks = dsaCurriculum.phases.reduce(
          (sum, phase) => sum + phase.estimatedWeeks,
          0,
        );

        const todayEntry = snapshot.dailyActivity[todayKey];
        let inactiveDaysLast7 = 0;
        for (let offset = 0; offset < 7; offset += 1) {
          const d = new Date(now.getTime() - offset * 86_400_000);
          const key = d.toISOString().slice(0, 10);
          const entry = snapshot.dailyActivity[key];
          const active =
            entry &&
            (entry.problemsSolved > 0 ||
              entry.problemsAttempted > 0 ||
              entry.revisionsCompleted > 0 ||
              entry.lessonsCompleted > 0 ||
              entry.minutesStudied > 0);
          if (!active) inactiveDaysLast7 += 1;
        }

        const missedTargets = {
          behindByProblems: Math.max(0, -projection.deltaProblems),
          todayProblemsSolved: todayEntry?.problemsSolved ?? 0,
          todayProblemTarget: snapshot.settings.dailyProblemTarget,
          todayMinutesStudied: todayEntry?.minutesStudied ?? 0,
          todayMinutesTarget: snapshot.settings.dailyMinutesTarget,
          inactiveDaysLast7,
        };

        const text = [
          `Timeline: ${projection.status} | Planned ${projection.projectedWeeks}w vs Curriculum ${curriculumEstimatedWeeks}w | ${projection.actualProblemsSolved}/${overall.problems.total} solved (delta ${projection.deltaProblems >= 0 ? "+" : ""}${projection.deltaProblems})`,
          `Daily target: ${snapshot.settings.dailyMinutesTarget}m/day (${projection.weeklyStudyHours}h/wk) | Est. completion: ${projection.estimatedCompletionDate ?? "unset"}`,
        ].join("\n");

        return toolSuccess(text, {
          status: projection.status,
          plannedWeeks: projection.projectedWeeks,
          curriculumEstimatedWeeks,
          dailyMinutesTarget: snapshot.settings.dailyMinutesTarget,
          dailyHours: projection.config.dailyHours,
          weeklyStudyHours: projection.weeklyStudyHours,
          weeklyRevisionHours: projection.weeklyRevisionHours,
          problemsPerWeek: projection.problemsPerWeek,
          expectedProblemsByNow: projection.expectedProblemsByNow,
          actualProblemsSolved: projection.actualProblemsSolved,
          totalProblems: overall.problems.total,
          deltaProblems: projection.deltaProblems,
          currentWeek: projection.currentWeek,
          estimatedCompletionDate: projection.estimatedCompletionDate,
          missedTargets,
          ...(args.includeWeeklyBreakdown
            ? { weeklyBreakdown: projection.weeklyBreakdown }
            : {}),
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 11. dsa_run_sandbox_tests
  server.registerTool(
    "dsa_run_sandbox_tests",
    {
      title: "Run DSA Sandbox Tests",
      description:
        "Use when executing solution code against a DSA problem's public or full test suite in an isolated E2B sandbox. Don't use for logging an attempt without running code (use dsa_update_problem).",
      inputSchema: z.strictObject({
        problem: z.union([z.number().int().min(1).max(180), z.string().min(1)]),
        code: z.string().min(1),
        language: sandboxLanguageSchema.default("python"),
        mode: sandboxExecuteModeSchema.default("run"),
        recordResult: z.boolean().default(false),
        usedHint: z.boolean().default(false),
        durationMinutes: z.number().int().min(0).max(480).default(0),
        timeoutMs: z.number().int().min(1000).max(15000).default(SANDBOX_TIMEOUT_MS),
      }),
      outputSchema: z.strictObject({
        problemId: z.number().int(),
        slug: z.string(),
        title: z.string(),
        language: sandboxLanguageSchema,
        mode: sandboxExecuteModeSchema,
        hasFullSuite: z.boolean(),
        passedAll: z.boolean(),
        passedCount: z.number().int(),
        totalCount: z.number().int(),
        runtimeMs: z.number().nullable(),
        timedOut: z.boolean(),
        stdout: z.string(),
        stderr: z.string(),
        testResults: z.array(
          z.strictObject({
            name: z.string(),
            passed: z.boolean(),
            expected: z.string(),
            actual: z.string(),
            error: z.string().nullable(),
          }),
        ),
        recorded: z.boolean(),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        if (Buffer.byteLength(args.code, "utf8") > MAX_CODE_BYTES) {
          return toolError(
            deps,
            "INVALID_INPUT",
            `Code exceeds maximum allowed size of 50KB (${MAX_CODE_BYTES} bytes).`,
          );
        }

        const resolved = resolveProblemInput(args.problem);
        if (!("problem" in resolved)) {
          return toolError(
            deps,
            "NOT_FOUND",
            `Problem "${String(args.problem)}" not found.`,
            "Provide a numeric ID (1-180), slug, or exact title.",
            resolved.suggestions,
          );
        }
        const problem = resolved.problem;

        if (!process.env.E2B_API_KEY?.trim()) {
          return toolError(
            deps,
            "SANDBOX_NOT_CONFIGURED",
            "E2B_API_KEY is not configured on the server.",
            "Set E2B_API_KEY in .env.local or your MCP server environment.",
          );
        }

        const sandboxConfig = getProblemSandboxConfig(problem.id, args.language);
        const runnerScript = buildSandboxRunnerScript(
          problem.id,
          args.code,
          args.mode,
          args.language,
        );

        const rawResult = await executeSandboxCode(runnerScript, args.language, {
          timeoutMs: args.timeoutMs,
        });

        const stdout = truncateField(rawResult.stdout, MAX_STREAM_CHARS);
        const stderr = truncateField(rawResult.stderr, MAX_STREAM_CHARS);
        const testResults = rawResult.testResults.map((t) => ({
          name: t.name,
          passed: t.passed,
          expected: truncateField(t.expected, MAX_TEST_FIELD_CHARS),
          actual: truncateField(t.actual, MAX_TEST_FIELD_CHARS),
          error: t.error !== null ? truncateField(t.error, MAX_TEST_FIELD_CHARS) : null,
        }));

        if (args.recordResult) {
          const now = deps.clock.now();
          await logDSAProblemAttempt(
            {
              problemId: problem.id,
              passedAllTests: rawResult.passedAll,
              usedHint: args.usedHint,
              durationMinutes: args.durationMinutes,
              language: args.language,
              notes: `Recorded via dsa_run_sandbox_tests (${args.mode})`,
              now,
            },
            { ownerId: getOwnerId(deps), now },
          );
        }

        const statusLabel = rawResult.timedOut
          ? "TIMED OUT"
          : rawResult.passedAll
            ? "PASSED"
            : "FAILED";
        const text = `Sandbox ${statusLabel} for #${problem.id} ${problem.title} (${args.language}, ${args.mode}): ${rawResult.passedCount}/${rawResult.totalCount} tests passed${rawResult.runtimeMs !== null ? ` in ${rawResult.runtimeMs}ms` : ""}.`;

        return toolSuccess(text, {
          problemId: problem.id,
          slug: problem.slug,
          title: problem.title,
          language: args.language,
          mode: args.mode,
          hasFullSuite: sandboxConfig.hasFullSuite,
          passedAll: rawResult.passedAll,
          passedCount: rawResult.passedCount,
          totalCount: rawResult.totalCount,
          runtimeMs: rawResult.runtimeMs,
          timedOut: rawResult.timedOut,
          stdout,
          stderr,
          testResults,
          recorded: args.recordResult,
          links: buildLinks(deps.config.webBaseUrl, problem.slug),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error, "SANDBOX_FAILED");
      }
    },
  );
}
