import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  dsaCurriculum,
  getDSALessonById,
  getDSAProblemById,
} from "@/content/dsa";
import { dsaDifficultySchema } from "@/content/dsa/schema";
import {
  createUndoStack,
  pushUndoSnapshot,
  parseDSABackupFile,
  type DSAUndoStack,
} from "@/lib/dsa/backup";
import { selectMockInterviewQuestions } from "@/lib/dsa/mock-interview";
import {
  calculateOverallProgress,
  getProblemProgress,
  isLessonCompleted,
  isProblemSolved,
} from "@/lib/dsa/progress";
import {
  buildRevisionQueue,
  DEFAULT_REVISION_INTERVALS,
} from "@/lib/dsa/revision";
import {
  createDSAMockInterview,
  exportDSABackupForOwner,
  getDSASnapshotForOwner,
  importDSABackup,
  updateDSALessonProgress,
  updateDSAStudyGoals,
} from "@/lib/dsa/service";
import { RoadmapError } from "@/lib/errors";
import type { Clock, DSAStoreMode, MCPRuntimeConfig } from "@/mcp/runtime";
import type { DSASnapshot } from "@/types/dsa";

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
const undoStacksByOwner = new Map<string, DSAUndoStack>();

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

function buildLinks(baseUrl: string, extra?: Record<string, string>): Record<string, string> {
  const base = baseUrl.replace(/\/+$/, "");
  return {
    dashboard: `${base}/dsa`,
    practice: `${base}/dsa/practice`,
    analytics: `${base}/dsa/analytics`,
    settings: `${base}/dsa/settings`,
    ...extra,
  };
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

function mapCaughtError(deps: MCPToolDeps, error: unknown) {
  if (error instanceof RoadmapError) {
    const code: ErrorCode =
      error.code === "NOT_FOUND"
        ? "NOT_FOUND"
        : error.code === "CONFLICT"
          ? "CONFLICT"
          : error.code === "INVALID_PROBLEM_ID" || error.status === 400
            ? "INVALID_INPUT"
            : "STORE_ERROR";
    return toolError(deps, code, error.message);
  }
  const msg = error instanceof Error ? error.message : String(error);
  if (/conflict|expectedUpdatedAt|stale/i.test(msg)) {
    return toolError(deps, "CONFLICT", msg);
  }
  return toolError(deps, "STORE_ERROR", msg);
}

function getOwnerId(deps: MCPToolDeps): string {
  return deps.ownerId ?? deps.config.ownerId;
}

function summarizeSnapshot(snapshot: DSASnapshot) {
  const overall = calculateOverallProgress(dsaCurriculum, snapshot);
  return {
    problemsTracked: Object.keys(snapshot.problems).length,
    solvedCount: overall.problems.solved,
    revisionAttempts: snapshot.revisionAttempts.length,
    lessonsCompleted: overall.lessonsCompleted,
    mockInterviews: snapshot.mockInterviews.length,
    updatedAt: snapshot.updatedAt,
  };
}

export function registerWorkflowTools(
  server: McpServer,
  getDeps: () => MCPToolDeps,
): void {
  // 12. dsa_get_daily_plan
  server.registerTool(
    "dsa_get_daily_plan",
    {
      title: "Get Daily DSA Study Plan",
      description:
        "Use when generating today's prioritized study plan sized to daily minutes and problem targets (due revisions -> current lesson -> next unsolved problems). Don't use for browsing all phases (use dsa_list_phases) or full revision history (use dsa_get_revision_queue).",
      inputSchema: z.strictObject({
        maxMinutes: z.number().int().min(10).max(480).optional(),
        maxProblems: z.number().int().min(1).max(20).optional(),
      }),
      outputSchema: z.strictObject({
        date: z.string(),
        budget: z.strictObject({
          dailyMinutesTarget: z.number().int(),
          dailyProblemTarget: z.number().int(),
          estimatedTotalMinutes: z.number().int(),
          remainingMinutesEstimate: z.number().int(),
        }),
        todayProgress: z.strictObject({
          problemsSolved: z.number().int(),
          revisionsCompleted: z.number().int(),
          lessonsCompleted: z.number().int(),
          minutesStudied: z.number().int(),
        }),
        dueRevisions: z.array(
          z.strictObject({
            problemId: z.number().int(),
            slug: z.string(),
            title: z.string(),
            difficulty: dsaDifficultySchema,
            bucket: z.enum(["overdue", "due"]),
            daysOverdue: z.number().int(),
            estimatedMinutes: z.number().int(),
          }),
        ),
        lesson: z
          .strictObject({
            lessonId: z.string(),
            phaseId: z.string(),
            phaseOrder: z.number().int(),
            title: z.string(),
            estimatedMinutes: z.number().int(),
          })
          .nullable(),
        nextProblems: z.array(
          z.strictObject({
            problemId: z.number().int(),
            slug: z.string(),
            title: z.string(),
            difficulty: dsaDifficultySchema,
            phaseOrder: z.number().int(),
            pattern: z.string(),
            status: z.string(),
            estimatedMinutes: z.number().int(),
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
        const now = deps.clock.now();
        const todayKey = deps.clock.todayKey();
        const snapshot = await getDSASnapshotForOwner(getOwnerId(deps));
        const budgetMinutes = args.maxMinutes ?? snapshot.settings.dailyMinutesTarget;
        const problemBudget = args.maxProblems ?? snapshot.settings.dailyProblemTarget;

        const todayRaw = snapshot.dailyActivity[todayKey];
        const todayProgress = {
          problemsSolved: todayRaw?.problemsSolved ?? 0,
          revisionsCompleted: todayRaw?.revisionsCompleted ?? 0,
          lessonsCompleted: todayRaw?.lessonsCompleted ?? 0,
          minutesStudied: todayRaw?.minutesStudied ?? 0,
        };

        let remainingMinutes = Math.max(0, budgetMinutes - todayProgress.minutesStudied);
        let usedMinutes = 0;

        // 1. Due revisions (overdue first, then due today; ~10m each)
        const queue = buildRevisionQueue(dsaCurriculum.problems, snapshot, now);
        const pendingRevs = [...queue.overdue, ...queue.due];
        const dueRevisions: Array<{
          problemId: number;
          slug: string;
          title: string;
          difficulty: "Easy" | "Medium" | "Hard";
          bucket: "overdue" | "due";
          daysOverdue: number;
          estimatedMinutes: number;
        }> = [];
        const REV_MINUTES = 10;
        for (const item of pendingRevs) {
          if (usedMinutes + REV_MINUTES > Math.max(remainingMinutes, 20) && dueRevisions.length > 0) {
            break;
          }
          dueRevisions.push({
            problemId: item.problem.id,
            slug: item.problem.slug,
            title: item.problem.title,
            difficulty: item.problem.difficulty,
            bucket: item.bucket === "overdue" ? "overdue" : "due",
            daysOverdue: item.daysOverdue,
            estimatedMinutes: REV_MINUTES,
          });
          usedMinutes += REV_MINUTES;
          if (dueRevisions.length >= 5) break;
        }

        // 2. Current incomplete lesson
        const orderedPhases = [...dsaCurriculum.phases].sort((a, b) => a.order - b.order);
        const nextLessonPhase = orderedPhases.find(
          (p) => !isLessonCompleted(snapshot, p.lesson.id),
        );
        let lesson: {
          lessonId: string;
          phaseId: string;
          phaseOrder: number;
          title: string;
          estimatedMinutes: number;
        } | null = null;
        if (nextLessonPhase && (budgetMinutes - usedMinutes >= 10 || dueRevisions.length === 0)) {
          const est = Math.min(nextLessonPhase.lesson.estimatedMinutes, Math.max(15, budgetMinutes - usedMinutes));
          lesson = {
            lessonId: nextLessonPhase.lesson.id,
            phaseId: nextLessonPhase.id,
            phaseOrder: nextLessonPhase.order,
            title: nextLessonPhase.lesson.title,
            estimatedMinutes: est,
          };
          usedMinutes += est;
        }

        // 3. Next unsolved problems
        const remainingProblemQuota = Math.max(1, problemBudget - todayProgress.problemsSolved);
        const nextProblems: Array<{
          problemId: number;
          slug: string;
          title: string;
          difficulty: "Easy" | "Medium" | "Hard";
          phaseOrder: number;
          pattern: string;
          status: string;
          estimatedMinutes: number;
        }> = [];
        for (const phase of orderedPhases) {
          for (const pid of phase.problemIds) {
            if (nextProblems.length >= remainingProblemQuota) break;
            const prob = getDSAProblemById(pid);
            if (!prob) continue;
            const prog = getProblemProgress(snapshot, pid);
            if (isProblemSolved(prog.status)) continue;
            const est = prob.difficulty === "Easy" ? 20 : prob.difficulty === "Medium" ? 30 : 45;
            if (nextProblems.length > 0 && usedMinutes + est > budgetMinutes) break;
            nextProblems.push({
              problemId: prob.id,
              slug: prob.slug,
              title: prob.title,
              difficulty: prob.difficulty,
              phaseOrder: prob.phaseOrder,
              pattern: prob.pattern,
              status: prog.status,
              estimatedMinutes: est,
            });
            usedMinutes += est;
          }
          if (nextProblems.length >= remainingProblemQuota) break;
        }

        remainingMinutes = Math.max(0, budgetMinutes - usedMinutes);

        const text = [
          `Daily Plan (${todayKey}, budget ${budgetMinutes}m / ${problemBudget} problems):`,
          `1. Revisions: ${dueRevisions.length} (${queue.totalPending} total pending)`,
          `2. Lesson: ${lesson ? `Phase ${lesson.phaseOrder} - ${lesson.title} (~${lesson.estimatedMinutes}m)` : "All lessons completed"}`,
          `3. Problems (${nextProblems.length}): ${nextProblems.map((p) => `#${p.problemId} ${p.title}`).join(", ") || "None"}`,
        ].join("\n");

        return toolSuccess(text, {
          date: todayKey,
          budget: {
            dailyMinutesTarget: budgetMinutes,
            dailyProblemTarget: problemBudget,
            estimatedTotalMinutes: usedMinutes,
            remainingMinutesEstimate: remainingMinutes,
          },
          todayProgress,
          dueRevisions,
          lesson,
          nextProblems,
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 13. dsa_update_lesson_progress
  server.registerTool(
    "dsa_update_lesson_progress",
    {
      title: "Update DSA Lesson Progress",
      description:
        "Use when recording a lesson visit, toggling a lesson section, marking a lesson completed, or updating lesson notes. Don't use for reading lesson content (use dsa_get_topic_lesson) or updating problem progress (use dsa_update_problem).",
      inputSchema: z.strictObject({
        lessonId: z.string().min(1),
        action: z.enum(["visit", "toggle_section", "set_completed", "update_notes"]),
        sectionId: z.string().min(1).optional(),
        completed: z.boolean().optional(),
        notes: z.string().max(20_000).optional(),
        dryRun: z.boolean().default(false),
        expectedUpdatedAt: z.string().optional(),
      }),
      outputSchema: z.strictObject({
        applied: z.boolean(),
        dryRun: z.boolean(),
        lessonId: z.string(),
        phaseOrder: z.number().int(),
        action: z.enum(["visit", "toggle_section", "set_completed", "update_notes"]),
        changes: z.strictObject({
          completed: z.strictObject({ before: z.boolean(), after: z.boolean() }),
          completedSectionsCount: z.strictObject({
            before: z.number().int(),
            after: z.number().int(),
          }),
          notesLength: z.strictObject({ before: z.number().int(), after: z.number().int() }),
        }),
        lessonProgress: z.strictObject({
          lessonId: z.string(),
          phaseOrder: z.number().int(),
          completed: z.boolean(),
          completedSections: z.array(z.string()),
          lastVisitedAt: z.string().nullable(),
          completedAt: z.string().nullable(),
        }),
        updatedAt: z.string(),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        const lesson = getDSALessonById(args.lessonId);
        if (!lesson) {
          return toolError(
            deps,
            "NOT_FOUND",
            `Lesson "${args.lessonId}" not found.`,
            "Provide a valid lessonId from dsa_list_phases.",
            dsaCurriculum.phases.slice(0, 5).map((p) => p.lesson.id),
          );
        }
        if (args.action === "toggle_section" && !args.sectionId) {
          return toolError(
            deps,
            "INVALID_INPUT",
            "sectionId is required when action is 'toggle_section'.",
          );
        }

        const phase = dsaCurriculum.phases.find((p) => p.lesson.id === args.lessonId);
        const phaseOrder = phase?.order ?? 0;
        const ownerId = getOwnerId(deps);
        const now = deps.clock.now();
        const nowIso = now.toISOString();
        const current = await getDSASnapshotForOwner(ownerId);

        const prev = current.lessons[args.lessonId] ?? {
          lessonId: args.lessonId,
          phaseOrder,
          completed: false,
          completedSections: [],
          lastVisitedAt: null,
          completedAt: null,
          notes: "",
        };

        let nextCompleted = prev.completed;
        let nextSections = [...prev.completedSections];
        let nextCompletedAt = prev.completedAt;
        let nextNotes = prev.notes;
        const nextLastVisitedAt =
          args.action === "visit" ? nowIso : (prev.lastVisitedAt ?? nowIso);

        if (args.action === "toggle_section" && args.sectionId) {
          nextSections = prev.completedSections.includes(args.sectionId)
            ? prev.completedSections.filter((s) => s !== args.sectionId)
            : [...prev.completedSections, args.sectionId];
        } else if (args.action === "set_completed") {
          nextCompleted = args.completed ?? !prev.completed;
          nextCompletedAt = nextCompleted ? (prev.completedAt ?? nowIso) : null;
        } else if (args.action === "update_notes") {
          nextNotes = args.notes ?? prev.notes;
        }

        const changes = {
          completed: { before: prev.completed, after: nextCompleted },
          completedSectionsCount: {
            before: prev.completedSections.length,
            after: nextSections.length,
          },
          notesLength: { before: prev.notes.length, after: nextNotes.length },
        };

        if (args.dryRun) {
          return toolSuccess(
            `[dryRun] Lesson "${lesson.title}" (${args.action}): completed=${String(nextCompleted)}, sections=${nextSections.length}.`,
            {
              applied: false,
              dryRun: true,
              lessonId: args.lessonId,
              phaseOrder,
              action: args.action,
              changes,
              lessonProgress: {
                lessonId: args.lessonId,
                phaseOrder,
                completed: nextCompleted,
                completedSections: nextSections,
                lastVisitedAt: nextLastVisitedAt,
                completedAt: nextCompletedAt,
              },
              updatedAt: current.updatedAt,
              links: buildLinks(deps.config.webBaseUrl),
              meta: buildMeta(deps),
            },
          );
        }

        const nextSnapshot = await updateDSALessonProgress(
          args.lessonId,
          {
            phaseOrder,
            action: args.action,
            sectionId: args.sectionId,
            completed: args.completed,
            notes: args.notes,
          },
          { ownerId, now, expectedUpdatedAt: args.expectedUpdatedAt },
        );
        const persisted = nextSnapshot.lessons[args.lessonId] ?? {
          lessonId: args.lessonId,
          phaseOrder,
          completed: nextCompleted,
          completedSections: nextSections,
          lastVisitedAt: nextLastVisitedAt,
          completedAt: nextCompletedAt,
          notes: nextNotes,
        };

        return toolSuccess(
          `Updated lesson "${lesson.title}" (${args.action}): completed=${String(persisted.completed)}, sections=${persisted.completedSections.length}.`,
          {
            applied: true,
            dryRun: false,
            lessonId: args.lessonId,
            phaseOrder,
            action: args.action,
            changes: {
              completed: { before: prev.completed, after: persisted.completed },
              completedSectionsCount: {
                before: prev.completedSections.length,
                after: persisted.completedSections.length,
              },
              notesLength: { before: prev.notes.length, after: persisted.notes.length },
            },
            lessonProgress: {
              lessonId: persisted.lessonId,
              phaseOrder: persisted.phaseOrder,
              completed: persisted.completed,
              completedSections: persisted.completedSections,
              lastVisitedAt: persisted.lastVisitedAt,
              completedAt: persisted.completedAt,
            },
            updatedAt: nextSnapshot.updatedAt,
            links: buildLinks(deps.config.webBaseUrl),
            meta: buildMeta(deps),
          },
        );
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 14. dsa_start_mock_interview
  server.registerTool(
    "dsa_start_mock_interview",
    {
      title: "Start DSA Mock Interview",
      description:
        "Use when starting a new timed mock interview session (30, 45, or 60 minutes) with curated or random problem selection. Don't use for viewing past mock interviews (use dsa_get_mock_history) or running sandbox tests (use dsa_run_sandbox_tests).",
      inputSchema: z.strictObject({
        durationMinutes: z.union([z.literal(30), z.literal(45), z.literal(60)]).default(45),
        mode: z
          .enum(["random", "topic", "difficulty", "mixed_easy_medium", "product_company"])
          .default("mixed_easy_medium"),
        phaseOrder: z.number().int().min(1).max(18).optional(),
        difficulty: dsaDifficultySchema.optional(),
        excludeSolved: z.boolean().default(false),
        excludeProblemIds: z.array(z.number().int().min(1).max(180)).optional(),
        seed: z.number().int().optional(),
        notes: z.string().max(20_000).optional(),
      }),
      outputSchema: z.strictObject({
        session: z.strictObject({
          id: z.string(),
          startedAt: z.string(),
          durationMinutes: z.number().int(),
          problemIds: z.array(z.number().int()),
          notes: z.string(),
        }),
        problems: z.array(
          z.strictObject({
            problemId: z.number().int(),
            slug: z.string(),
            title: z.string(),
            difficulty: dsaDifficultySchema,
            phaseOrder: z.number().int(),
            pattern: z.string(),
          }),
        ),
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
        const ownerId = getOwnerId(deps);
        const now = deps.clock.now();
        const snapshot = await getDSASnapshotForOwner(ownerId);

        const excludeSet = new Set<number>(args.excludeProblemIds ?? []);
        if (args.excludeSolved) {
          for (const prog of Object.values(snapshot.problems)) {
            if (isProblemSolved(prog.status)) {
              excludeSet.add(prog.problemId);
            }
          }
        }

        const selected = selectMockInterviewQuestions(dsaCurriculum.problems, {
          durationMinutes: args.durationMinutes,
          mode: args.mode,
          phaseOrder: args.phaseOrder,
          difficulty: args.difficulty,
          excludeProblemIds: [...excludeSet],
          seed: args.seed,
        });

        if (selected.length === 0) {
          return toolError(
            deps,
            "CONFLICT",
            "No eligible problems available for the requested mock interview filters.",
            "Try setting excludeSolved: false or broadening mode/filters.",
          );
        }

        const { session } = await createDSAMockInterview(
          {
            durationMinutes: args.durationMinutes,
            problemIds: selected.map((p) => p.id),
            notes: args.notes,
          },
          { ownerId, now },
        );

        const problems = selected.map((p) => ({
          problemId: p.id,
          slug: p.slug,
          title: p.title,
          difficulty: p.difficulty,
          phaseOrder: p.phaseOrder,
          pattern: p.pattern,
        }));

        const text = [
          `Started ${args.durationMinutes}m mock interview (${args.mode}) | Session ID: ${session.id}`,
          `Problems: ${problems.map((p) => `#${p.problemId} ${p.title} (${p.difficulty})`).join(", ")}`,
        ].join("\n");

        return toolSuccess(text, {
          session: {
            id: session.id,
            startedAt: session.startedAt,
            durationMinutes: session.durationMinutes,
            problemIds: session.problemIds,
            notes: session.notes,
          },
          problems,
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 15. dsa_get_mock_history
  server.registerTool(
    "dsa_get_mock_history",
    {
      title: "Get DSA Mock Interview History",
      description:
        "Use when reviewing past and active mock interview sessions, scores, and problem results. Don't use for starting a new mock interview (use dsa_start_mock_interview).",
      inputSchema: z.strictObject({
        limit: z.number().int().min(1).max(50).default(10),
        includeResults: z.boolean().default(true),
      }),
      outputSchema: z.strictObject({
        summary: z.strictObject({
          totalSessions: z.number().int(),
          completedSessions: z.number().int(),
          averageScore: z.number().nullable(),
          bestScore: z.number().nullable(),
        }),
        sessions: z.array(
          z.strictObject({
            id: z.string(),
            startedAt: z.string(),
            completedAt: z.string().nullable(),
            durationMinutes: z.number().int(),
            problemIds: z.array(z.number().int()),
            overallScore: z.number().nullable(),
            notes: z.string(),
            results: z
              .array(
                z.strictObject({
                  problemId: z.number().int(),
                  solved: z.boolean(),
                  timeSpentMinutes: z.number().int(),
                  usedHint: z.boolean(),
                  testsPassed: z.number().int(),
                  testsTotal: z.number().int(),
                  sandboxVerified: z.boolean(),
                }),
              )
              .optional(),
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
        const all = snapshot.mockInterviews;
        const completed = all.filter(
          (m) => m.completedAt !== null && m.overallScore !== null,
        );
        const scores = completed
          .map((m) => m.overallScore)
          .filter((s): s is number => s !== null);
        const averageScore =
          scores.length > 0
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : null;
        const bestScore = scores.length > 0 ? Math.max(...scores) : null;

        const sessions = all.slice(0, args.limit).map((m) => ({
          id: m.id,
          startedAt: m.startedAt,
          completedAt: m.completedAt,
          durationMinutes: m.durationMinutes,
          problemIds: m.problemIds,
          overallScore: m.overallScore,
          notes: m.notes.slice(0, 200),
          ...(args.includeResults
            ? {
                results: m.results.map((r) => ({
                  problemId: r.problemId,
                  solved: r.solved,
                  timeSpentMinutes: r.timeSpentMinutes,
                  usedHint: r.usedHint,
                  testsPassed: r.testsPassed,
                  testsTotal: r.testsTotal,
                  sandboxVerified: r.sandboxVerified,
                })),
              }
            : {}),
        }));

        const text = `Mock History: ${all.length} total (${completed.length} completed)${averageScore !== null ? ` | Avg: ${averageScore}% | Best: ${bestScore}%` : ""}`;

        return toolSuccess(text, {
          summary: {
            totalSessions: all.length,
            completedSessions: completed.length,
            averageScore,
            bestScore,
          },
          sessions,
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 16. dsa_get_settings
  server.registerTool(
    "dsa_get_settings",
    {
      title: "Get DSA Study Settings",
      description:
        "Use when reading current study goal settings (daily/weekly targets, daily minutes, target date, interview focus, preferred language, and spaced-repetition intervals). Don't use for modifying settings (use dsa_update_settings).",
      inputSchema: z.strictObject({}),
      outputSchema: z.strictObject({
        settings: z.strictObject({
          dailyProblemTarget: z.number().int(),
          weeklyProblemTarget: z.number().int(),
          dailyMinutesTarget: z.number().int(),
          targetDate: z.string().nullable(),
          interviewFocus: z.enum(["general", "faang", "startup", "competitive"]),
          preferredLanguage: z.enum(["python", "typescript", "cpp", "java", "go"]),
          revisionIntervals: z.array(z.number().int()),
        }),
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
    async () => {
      const deps = getDeps();
      try {
        const snapshot = await getDSASnapshotForOwner(getOwnerId(deps));
        const settings = {
          ...snapshot.settings,
          revisionIntervals: [...DEFAULT_REVISION_INTERVALS],
        };
        const text = `Settings: ${settings.dailyProblemTarget}/day, ${settings.weeklyProblemTarget}/wk, ${settings.dailyMinutesTarget}m/day | Focus: ${settings.interviewFocus} | Lang: ${settings.preferredLanguage} | SR: [${settings.revisionIntervals.join(", ")}]`;

        return toolSuccess(text, {
          settings,
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 17. dsa_update_settings
  server.registerTool(
    "dsa_update_settings",
    {
      title: "Update DSA Study Settings",
      description:
        "Use when updating study goal settings (daily/weekly targets, daily minutes, target date, interview focus, preferred language) or validating spaced-repetition intervals. Don't use for reading settings (use dsa_get_settings).",
      inputSchema: z.strictObject({
        dailyProblemTarget: z.number().int().min(1).max(20).optional(),
        weeklyProblemTarget: z.number().int().min(1).max(100).optional(),
        dailyMinutesTarget: z.number().int().min(15).max(480).optional(),
        targetDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .nullable()
          .optional(),
        interviewFocus: z
          .enum(["general", "faang", "startup", "competitive"])
          .optional(),
        preferredLanguage: z
          .enum(["python", "typescript", "cpp", "java", "go"])
          .optional(),
        revisionIntervals: z
          .array(z.number().int().positive())
          .min(1)
          .max(12)
          .optional(),
        dryRun: z.boolean().default(false),
        expectedUpdatedAt: z.string().optional(),
      }),
      outputSchema: z.strictObject({
        applied: z.boolean(),
        dryRun: z.boolean(),
        changes: z.array(
          z.strictObject({
            field: z.string(),
            before: z.union([z.string(), z.number(), z.null(), z.array(z.number().int())]),
            after: z.union([z.string(), z.number(), z.null(), z.array(z.number().int())]),
          }),
        ),
        settings: z.strictObject({
          dailyProblemTarget: z.number().int(),
          weeklyProblemTarget: z.number().int(),
          dailyMinutesTarget: z.number().int(),
          targetDate: z.string().nullable(),
          interviewFocus: z.enum(["general", "faang", "startup", "competitive"]),
          preferredLanguage: z.enum(["python", "typescript", "cpp", "java", "go"]),
          revisionIntervals: z.array(z.number().int()),
        }),
        updatedAt: z.string(),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        if (args.revisionIntervals) {
          for (let i = 1; i < args.revisionIntervals.length; i += 1) {
            const prevVal = args.revisionIntervals[i - 1]!;
            const currVal = args.revisionIntervals[i]!;
            if (currVal <= prevVal) {
              return toolError(
                deps,
                "INVALID_INPUT",
                "revisionIntervals must be strictly ascending positive integers (e.g. [1, 3, 7, 14, 30]).",
              );
            }
          }
        }

        const ownerId = getOwnerId(deps);
        const now = deps.clock.now();
        const current = await getDSASnapshotForOwner(ownerId);
        const before = current.settings;

        const patch = {
          ...(args.dailyProblemTarget !== undefined
            ? { dailyProblemTarget: args.dailyProblemTarget }
            : {}),
          ...(args.weeklyProblemTarget !== undefined
            ? { weeklyProblemTarget: args.weeklyProblemTarget }
            : {}),
          ...(args.dailyMinutesTarget !== undefined
            ? { dailyMinutesTarget: args.dailyMinutesTarget }
            : {}),
          ...(args.targetDate !== undefined ? { targetDate: args.targetDate } : {}),
          ...(args.interviewFocus !== undefined
            ? { interviewFocus: args.interviewFocus }
            : {}),
          ...(args.preferredLanguage !== undefined
            ? { preferredLanguage: args.preferredLanguage }
            : {}),
        };

        const after = { ...before, ...patch };
        const changes: Array<{
          field: string;
          before: string | number | null | number[];
          after: string | number | null | number[];
        }> = [];
        for (const key of Object.keys(patch) as Array<keyof typeof before>) {
          if (before[key] !== after[key]) {
            changes.push({ field: key, before: before[key], after: after[key] });
          }
        }
        if (args.revisionIntervals) {
          changes.push({
            field: "revisionIntervals",
            before: [...DEFAULT_REVISION_INTERVALS],
            after: args.revisionIntervals,
          });
        }

        const effectiveIntervals = args.revisionIntervals ?? [...DEFAULT_REVISION_INTERVALS];

        if (args.dryRun) {
          return toolSuccess(
            `[dryRun] Settings preview: ${changes.length} change(s).`,
            {
              applied: false,
              dryRun: true,
              changes,
              settings: { ...after, revisionIntervals: effectiveIntervals },
              updatedAt: current.updatedAt,
              links: buildLinks(deps.config.webBaseUrl),
              meta: buildMeta(deps),
            },
          );
        }

        const nextSnapshot = await updateDSAStudyGoals(patch, {
          ownerId,
          now,
          expectedUpdatedAt: args.expectedUpdatedAt,
        });

        return toolSuccess(
          `Updated study settings (${changes.length} change(s)).`,
          {
            applied: true,
            dryRun: false,
            changes,
            settings: {
              ...nextSnapshot.settings,
              revisionIntervals: effectiveIntervals,
            },
            updatedAt: nextSnapshot.updatedAt,
            links: buildLinks(deps.config.webBaseUrl),
            meta: buildMeta(deps),
          },
        );
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 18. dsa_export_backup
  server.registerTool(
    "dsa_export_backup",
    {
      title: "Export DSA Progress Backup",
      description:
        "Use when exporting the user's complete DSA progress as a versioned backup JSON object (dsa-tracker-backup v1). Don't use for restoring a backup (use dsa_import_backup).",
      inputSchema: z.strictObject({
        includeCodeSnippets: z.boolean().default(true),
      }),
      outputSchema: z.strictObject({
        backup: z.record(z.string(), z.unknown()),
        summary: z.strictObject({
          problemsTracked: z.number().int(),
          solvedCount: z.number().int(),
          revisionAttempts: z.number().int(),
          lessonsCompleted: z.number().int(),
          mockInterviews: z.number().int(),
          updatedAt: z.string(),
        }),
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
        const backup = await exportDSABackupForOwner(getOwnerId(deps), now);
        if (!args.includeCodeSnippets) {
          for (const prog of Object.values(backup.data.problems)) {
            prog.codeSnippet = "";
          }
          for (const mock of backup.data.mockInterviews) {
            for (const res of mock.results) {
              res.submittedCode = "";
            }
          }
        }
        const summary = summarizeSnapshot(backup.data);
        const text = `Exported backup (v${backup.version}): ${summary.solvedCount} solved, ${summary.problemsTracked} tracked, ${summary.revisionAttempts} revisions, ${summary.mockInterviews} mocks.`;

        return toolSuccess(text, {
          backup: backup as unknown as Record<string, unknown>,
          summary,
          links: buildLinks(deps.config.webBaseUrl),
          meta: buildMeta(deps),
        });
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );

  // 19. dsa_import_backup
  server.registerTool(
    "dsa_import_backup",
    {
      title: "Import DSA Progress Backup",
      description:
        "Use when validating or restoring a dsa-tracker-backup v1 JSON payload. Defaults to dryRun=true; requires dryRun=false and confirm=true to overwrite current progress, and snapshots current state for undo. Don't use for exporting progress (use dsa_export_backup).",
      inputSchema: z.strictObject({
        backup: z.unknown(),
        dryRun: z.boolean().default(true),
        confirm: z.boolean().default(false),
      }),
      outputSchema: z.strictObject({
        applied: z.boolean(),
        dryRun: z.boolean(),
        requiresConfirm: z.boolean(),
        before: z.strictObject({
          problemsTracked: z.number().int(),
          solvedCount: z.number().int(),
          revisionAttempts: z.number().int(),
          lessonsCompleted: z.number().int(),
          mockInterviews: z.number().int(),
          updatedAt: z.string(),
        }),
        after: z.strictObject({
          problemsTracked: z.number().int(),
          solvedCount: z.number().int(),
          revisionAttempts: z.number().int(),
          lessonsCompleted: z.number().int(),
          mockInterviews: z.number().int(),
          updatedAt: z.string(),
        }),
        undoAvailable: z.boolean(),
        undoStackDepth: z.number().int(),
        links: linksSchema,
        meta: metaSchema,
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      const deps = getDeps();
      try {
        const parsed = parseDSABackupFile(args.backup);
        if (!parsed.ok) {
          return toolError(
            deps,
            "INVALID_INPUT",
            `Invalid backup payload: ${parsed.error}`,
            "Provide a valid dsa-tracker-backup v1 JSON object.",
          );
        }

        const ownerId = getOwnerId(deps);
        const current = await getDSASnapshotForOwner(ownerId);
        const before = summarizeSnapshot(current);
        const after = summarizeSnapshot(parsed.backup.data);
        const existingStack = undoStacksByOwner.get(ownerId) ?? createUndoStack(10);

        if (args.dryRun) {
          return toolSuccess(
            `[dryRun] Backup valid (v${parsed.backup.version}). Current: ${before.solvedCount} solved -> Incoming: ${after.solvedCount} solved. Pass dryRun=false and confirm=true to apply.`,
            {
              applied: false,
              dryRun: true,
              requiresConfirm: true,
              before,
              after,
              undoAvailable: existingStack.undoStack.length > 0,
              undoStackDepth: existingStack.undoStack.length,
              links: buildLinks(deps.config.webBaseUrl),
              meta: buildMeta(deps),
            },
          );
        }

        if (!args.confirm) {
          return toolError(
            deps,
            "INVALID_INPUT",
            "Importing a backup overwrites all existing progress. Pass confirm: true along with dryRun: false to apply.",
          );
        }

        const nextStack = pushUndoSnapshot(existingStack, current);
        undoStacksByOwner.set(ownerId, nextStack);

        const imported = await importDSABackup(parsed.backup, ownerId);
        const importedSummary = summarizeSnapshot(imported);

        return toolSuccess(
          `Imported backup (v${parsed.backup.version}): ${before.solvedCount} -> ${importedSummary.solvedCount} solved. Previous state snapshotted for undo (depth=${nextStack.undoStack.length}).`,
          {
            applied: true,
            dryRun: false,
            requiresConfirm: false,
            before,
            after: importedSummary,
            undoAvailable: true,
            undoStackDepth: nextStack.undoStack.length,
            links: buildLinks(deps.config.webBaseUrl),
            meta: buildMeta(deps),
          },
        );
      } catch (error) {
        return mapCaughtError(deps, error);
      }
    },
  );
}
