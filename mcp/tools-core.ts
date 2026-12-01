import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  dsaCurriculum,
  dsaDifficultySchema,
  dsaProblemById,
  dsaResourceKindSchema,
} from "@/content/dsa";
import {
  calculateDSAStreak,
  calculatePhaseProgress,
  calculateTopicProgress,
  getProblemProgress,
  isProblemSolved,
} from "@/lib/dsa/progress";
import { buildRevisionQueue } from "@/lib/dsa/revision";
import {
  getDSASnapshotForOwner,
  logDSAProblemAttempt,
  updateDSAProblemMeta,
} from "@/lib/dsa/service";
import {
  buildLinks,
  buildMeta,
  deriveStudyProgress,
  LESSON_SECTION_KEYS,
  mapServiceError,
  mcpLinksSchema,
  mcpMetaSchema,
  measureLessonSectionChars,
  resolveProblem,
  resolveTopic,
  toolError,
  toolSuccess,
  type DerivedTopicRef,
  type MCPToolDeps,
} from "@/mcp/helpers";
import {
  isoDateTimeSchema,
  problemStatusSchema,
  userProblemProgressSchema,
  type ProblemStatus,
} from "@/types/dsa";

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  idempotentHint: true,
  destructiveHint: false,
  openWorldHint: false,
} as const;

const MUTATING_IDEMPOTENT_ANNOTATIONS = {
  readOnlyHint: false,
  idempotentHint: true,
  destructiveHint: false,
  openWorldHint: false,
} as const;

const derivedTopicRefSchema = z
  .object({
    phaseId: z.string(),
    phaseOrder: z.number().int(),
    phaseTitle: z.string(),
    topicId: z.string(),
    topicTitle: z.string(),
    topicOrder: z.number().int(),
    lessonId: z.string(),
    lessonCompleted: z.boolean(),
    phasePercent: z.number(),
    topicPercent: z.number(),
  })
  .strict();

function toDerivedTopicOutput(ref: DerivedTopicRef) {
  return {
    phaseId: ref.phaseId,
    phaseOrder: ref.phaseOrder,
    phaseTitle: ref.phaseTitle,
    topicId: ref.topicId,
    topicTitle: ref.topicTitle,
    topicOrder: ref.topicOrder,
    lessonId: ref.lessonId,
    lessonCompleted: ref.lessonCompleted,
    phasePercent: ref.phaseProgress.percent,
    topicPercent: ref.topicProgress.percent,
  };
}

function truncateNotes(notes: string, maxLen = 120): string {
  if (notes.length <= maxLen) return notes;
  return `${notes.slice(0, maxLen - 3)}...`;
}

function formatLines(lines: string[], maxLines = 15): string {
  return lines.slice(0, maxLines).join("\n");
}

/**
 * Registers Tier 1 core study tools (1-6) on the given MCP server.
 */
export function registerCoreTools(
  server: McpServer,
  getDeps: () => MCPToolDeps,
): void {
  // -------------------------------------------------------------------------
  // 1. dsa_get_next_step
  // -------------------------------------------------------------------------
  server.registerTool(
    "dsa_get_next_step",
    {
      title: "Get Next DSA Study Step",
      description:
        "Use when deciding what topic, lesson, or problem to study next based on current progress, streak, and due revisions. Don't use for listing all 19 phases or searching problems by filter.",
      inputSchema: z.object({}).strict(),
      outputSchema: z
        .object({
          completedCurriculum: z.boolean(),
          recommendedAction: z.enum(["study_lesson", "solve_problem", "review_or_mock"]),
          current: derivedTopicRefSchema.nullable(),
          next: derivedTopicRefSchema.nullable(),
          upcoming: z.array(derivedTopicRefSchema),
          nextProblems: z.array(
            z
              .object({
                id: z.number().int(),
                slug: z.string(),
                title: z.string(),
                difficulty: dsaDifficultySchema,
                pattern: z.string(),
                phaseOrder: z.number().int(),
              })
              .strict(),
          ),
          overall: z
            .object({
              solved: z.number().int(),
              total: z.number().int(),
              percent: z.number(),
              lessonsCompleted: z.number().int(),
              lessonsTotal: z.number().int(),
              phasesCompleted: z.number().int(),
              phasesTotal: z.number().int(),
            })
            .strict(),
          streak: z
            .object({
              currentStreak: z.number().int(),
              longestStreak: z.number().int(),
              activeDaysTotal: z.number().int(),
            })
            .strict(),
          dueRevisionsCount: z.number().int(),
          meta: mcpMetaSchema,
          links: mcpLinksSchema,
        })
        .strict(),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async () => {
      try {
        const deps = getDeps();
        const now = deps.clock.now();
        const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
        const derived = deriveStudyProgress(snapshot);
        const streak = calculateDSAStreak(snapshot.dailyActivity, now);
        const revisionQueue = buildRevisionQueue(dsaCurriculum.problems, snapshot, now);
        const dueRevisionsCount = revisionQueue.overdue.length + revisionQueue.due.length;

        const payload = {
          completedCurriculum: derived.completedCurriculum,
          recommendedAction: derived.recommendedAction,
          current: derived.current ? toDerivedTopicOutput(derived.current) : null,
          next: derived.next ? toDerivedTopicOutput(derived.next) : null,
          upcoming: derived.upcoming.map(toDerivedTopicOutput),
          nextProblems: derived.nextProblems.map((p) => ({
            id: p.id,
            slug: p.slug,
            title: p.title,
            difficulty: p.difficulty,
            pattern: p.pattern,
            phaseOrder: p.phaseOrder,
          })),
          overall: {
            solved: derived.overall.problems.solved,
            total: derived.overall.problems.total,
            percent: derived.overall.problems.percent,
            lessonsCompleted: derived.overall.lessonsCompleted,
            lessonsTotal: derived.overall.lessonsTotal,
            phasesCompleted: derived.overall.phasesCompleted,
            phasesTotal: derived.overall.phasesTotal,
          },
          streak,
          dueRevisionsCount,
          meta: buildMeta(deps),
          links: buildLinks(deps.config.webBaseUrl, {
            phaseOrder: derived.current?.phaseOrder,
            topicId: derived.current?.topicId,
            problemId: derived.nextProblems[0]?.id,
          }),
        };

        const lines = [
          `Progress: ${payload.overall.solved}/${payload.overall.total} problems (${payload.overall.percent}%), ${payload.overall.lessonsCompleted}/${payload.overall.lessonsTotal} lessons`,
          `Streak: ${streak.currentStreak}d current (${streak.longestStreak}d best) | Due revisions: ${dueRevisionsCount}`,
          derived.current
            ? `Current: Phase ${derived.current.phaseOrder}.${derived.current.topicOrder} — ${derived.current.topicTitle} (${derived.recommendedAction})`
            : "Curriculum complete — focus on revisions and mock interviews.",
          derived.next
            ? `Next: Phase ${derived.next.phaseOrder}.${derived.next.topicOrder} — ${derived.next.topicTitle}`
            : "Next: none",
          ...payload.nextProblems.map(
            (p) => `- #${p.id} ${p.title} [${p.difficulty}] (${p.pattern})`,
          ),
        ];

        return toolSuccess(formatLines(lines), payload);
      } catch (error) {
        return mapServiceError(error);
      }
    },
  );

  // -------------------------------------------------------------------------
  // 2. dsa_list_phases
  // -------------------------------------------------------------------------
  server.registerTool(
    "dsa_list_phases",
    {
      title: "List DSA Curriculum Phases",
      description:
        "Use when browsing all 19 curriculum phases (0-18) with completion percentages and optional topic breakdowns. Don't use for reading a full lesson or searching individual problems.",
      inputSchema: z
        .object({
          includeTopics: z.boolean().default(false),
        })
        .strict(),
      outputSchema: z
        .object({
          phases: z.array(
            z
              .object({
                id: z.string(),
                order: z.number().int(),
                title: z.string(),
                subtitle: z.string(),
                estimatedWeeks: z.number().int(),
                lessonId: z.string(),
                lessonCompleted: z.boolean(),
                problemsSolved: z.number().int(),
                problemsTotal: z.number().int(),
                percent: z.number(),
                topics: z
                  .array(
                    z
                      .object({
                        id: z.string(),
                        title: z.string(),
                        order: z.number().int(),
                        estimatedMinutes: z.number().int().nullable(),
                        problemsSolved: z.number().int(),
                        problemsTotal: z.number().int(),
                        percent: z.number(),
                      })
                      .strict(),
                  )
                  .optional(),
              })
              .strict(),
          ),
          overall: z
            .object({
              solved: z.number().int(),
              total: z.number().int(),
              percent: z.number(),
              phasesCompleted: z.number().int(),
              phasesTotal: z.number().int(),
            })
            .strict(),
          meta: mcpMetaSchema,
          links: mcpLinksSchema,
        })
        .strict(),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const deps = getDeps();
        const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
        const derived = deriveStudyProgress(snapshot);
        const orderedPhases = [...dsaCurriculum.phases].sort((a, b) => a.order - b.order);

        const phases = orderedPhases.map((phase) => {
          const progress = calculatePhaseProgress(phase, dsaCurriculum.problems, snapshot);
          const base = {
            id: phase.id,
            order: phase.order,
            title: phase.title,
            subtitle: phase.subtitle,
            estimatedWeeks: phase.estimatedWeeks,
            lessonId: phase.lesson.id,
            lessonCompleted: progress.lessonCompleted,
            problemsSolved: progress.problemsSolved,
            problemsTotal: progress.problemsTotal,
            percent: progress.percent,
          };
          if (!args.includeTopics) return base;

          const topics = [...phase.topics]
            .sort((a, b) => a.order - b.order)
            .map((topic) => {
              const tp = calculateTopicProgress(topic, phase, dsaCurriculum.problems, snapshot);
              return {
                id: topic.id,
                title: topic.title,
                order: topic.order,
                estimatedMinutes: topic.estimatedMinutes ?? null,
                problemsSolved: tp.problemsSolved,
                problemsTotal: tp.problemsTotal,
                percent: tp.percent,
              };
            });
          return { ...base, topics };
        });

        const payload = {
          phases,
          overall: {
            solved: derived.overall.problems.solved,
            total: derived.overall.problems.total,
            percent: derived.overall.problems.percent,
            phasesCompleted: derived.overall.phasesCompleted,
            phasesTotal: derived.overall.phasesTotal,
          },
          meta: buildMeta(deps),
          links: buildLinks(deps.config.webBaseUrl),
        };

        const activePhases = phases.filter((p) => p.percent > 0 && p.percent < 100);
        const nextUnstarted = phases.find((p) => p.percent === 0);
        const lines = [
          `Phases: ${payload.overall.phasesCompleted}/${payload.overall.phasesTotal} complete | Problems: ${payload.overall.solved}/${payload.overall.total} (${payload.overall.percent}%)`,
          `In progress: ${activePhases.length > 0 ? activePhases.map((p) => `P${p.order} (${p.percent}%)`).join(", ") : "none"}`,
          nextUnstarted
            ? `Next unstarted: Phase ${nextUnstarted.order} — ${nextUnstarted.title}`
            : "All phases started or complete.",
          ...phases.slice(0, 10).map(
            (p) => `P${p.order}: ${p.title} — ${p.problemsSolved}/${p.problemsTotal} (${p.percent}%)`,
          ),
          phases.length > 10 ? `...and ${phases.length - 10} more phases in structuredContent.` : "",
        ].filter(Boolean);

        return toolSuccess(formatLines(lines), payload);
      } catch (error) {
        return mapServiceError(error);
      }
    },
  );

  // -------------------------------------------------------------------------
  // 3. dsa_get_topic_lesson
  // -------------------------------------------------------------------------
  const lessonSectionKeySchema = z.enum(LESSON_SECTION_KEYS);

  server.registerTool(
    "dsa_get_topic_lesson",
    {
      title: "Get Topic & Lesson Content",
      description:
        "Use when inspecting a topic and its phase lesson outline (char counts by default) or fetching specific lesson sections / 'all'. Don't use for listing all phases or updating lesson completion.",
      inputSchema: z
        .object({
          topic: z.string().trim().min(1),
          sections: z
            .union([z.literal("all"), z.array(lessonSectionKeySchema).min(1)])
            .optional(),
        })
        .strict(),
      outputSchema: z
        .object({
          topic: z
            .object({
              id: z.string(),
              title: z.string(),
              summary: z.string(),
              phaseId: z.string(),
              phaseOrder: z.number().int(),
              phaseTitle: z.string(),
              topicOrder: z.number().int(),
              estimatedMinutes: z.number().int().nullable(),
              subtopics: z.array(
                z
                  .object({
                    id: z.string(),
                    title: z.string(),
                    order: z.number().int(),
                  })
                  .strict(),
              ),
            })
            .strict(),
          lesson: z
            .object({
              id: z.string(),
              title: z.string(),
              visualizerId: z.string(),
              estimatedMinutes: z.number().int(),
              completed: z.boolean(),
              completedSections: z.array(z.string()),
              lastVisitedAt: z.string().nullable(),
              completedAt: z.string().nullable(),
            })
            .strict(),
          outline: z.array(
            z
              .object({
                key: lessonSectionKeySchema,
                charCount: z.number().int(),
                completed: z.boolean(),
              })
              .strict(),
          ),
          sectionBodies: z.record(z.string(), z.unknown()).optional(),
          meta: mcpMetaSchema,
          links: mcpLinksSchema,
        })
        .strict(),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const deps = getDeps();
        const resolved = resolveTopic(args.topic);
        if (!resolved.ok) {
          return toolError(
            "NOT_FOUND",
            `Topic "${args.topic}" was not found.`,
            "Provide a topic ID (e.g. 'dsa-topic-7-1'), number (e.g. '7.1'), or exact title.",
            resolved.suggestions,
          );
        }

        const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
        const { topic, phase } = resolved;
        const { lesson } = phase;
        const lessonProgress = snapshot.lessons[lesson.id];
        const completedSet = new Set(lessonProgress?.completedSections ?? []);

        const outline = LESSON_SECTION_KEYS.map((key) => ({
          key,
          charCount: measureLessonSectionChars(lesson.sections, key),
          completed: completedSet.has(key),
        }));

        let sectionBodies: Record<string, unknown> | undefined;
        if (args.sections === "all") {
          sectionBodies = { ...lesson.sections };
        } else if (Array.isArray(args.sections)) {
          sectionBodies = {};
          for (const key of args.sections) {
            sectionBodies[key] = lesson.sections[key];
          }
        }

        const payload = {
          topic: {
            id: topic.id,
            title: topic.title,
            summary: topic.summary,
            phaseId: phase.id,
            phaseOrder: phase.order,
            phaseTitle: phase.title,
            topicOrder: topic.order,
            estimatedMinutes: topic.estimatedMinutes ?? null,
            subtopics: [...topic.subtopics]
              .sort((a, b) => a.order - b.order)
              .map((s) => ({ id: s.id, title: s.title, order: s.order })),
          },
          lesson: {
            id: lesson.id,
            title: lesson.title,
            visualizerId: lesson.visualizerId,
            estimatedMinutes: lesson.estimatedMinutes,
            completed: lessonProgress?.completed ?? false,
            completedSections: lessonProgress?.completedSections ?? [],
            lastVisitedAt: lessonProgress?.lastVisitedAt ?? null,
            completedAt: lessonProgress?.completedAt ?? null,
          },
          outline,
          ...(sectionBodies ? { sectionBodies } : {}),
          meta: buildMeta(deps),
          links: buildLinks(deps.config.webBaseUrl, {
            phaseOrder: phase.order,
            topicId: topic.id,
          }),
        };

        const lines = [
          `Topic ${phase.order}.${topic.order}: ${topic.title} (${topic.id})`,
          `Lesson: ${lesson.title} (${lesson.estimatedMinutes}m, completed=${payload.lesson.completed})`,
          sectionBodies
            ? `Loaded sections (${Object.keys(sectionBodies).length}): ${Object.keys(sectionBodies).join(", ")}`
            : `Outline (${outline.length} sections, pass sections:["overview",...] or "all" for bodies):`,
          ...outline
            .slice(0, 10)
            .map((s) => `- ${s.key}: ${s.charCount} chars${s.completed ? " [done]" : ""}`),
          outline.length > 10 ? `...and ${outline.length - 10} more sections in structuredContent.` : "",
        ].filter(Boolean);

        return toolSuccess(formatLines(lines), payload);
      } catch (error) {
        return mapServiceError(error);
      }
    },
  );

  // -------------------------------------------------------------------------
  // 4. dsa_search_problems
  // -------------------------------------------------------------------------
  server.registerTool(
    "dsa_search_problems",
    {
      title: "Search DSA Problems",
      description:
        "Use when filtering or paginating the 180 DSA problems by query, phase, difficulty, pattern substring, status, or bookmark, with optional facets. Don't use for fetching full problem approach steps or hints (use dsa_get_problem).",
      inputSchema: z
        .object({
          query: z.string().trim().optional(),
          phaseOrder: z.number().int().min(1).max(18).optional(),
          difficulty: dsaDifficultySchema.optional(),
          pattern: z.string().trim().optional(),
          status: problemStatusSchema.optional(),
          bookmarked: z.boolean().optional(),
          includeFacets: z.boolean().default(false),
          limit: z.number().int().min(1).max(100).default(25),
          offset: z.number().int().min(0).default(0),
        })
        .strict(),
      outputSchema: z
        .object({
          total: z.number().int(),
          limit: z.number().int(),
          offset: z.number().int(),
          nextOffset: z.number().int().nullable(),
          items: z.array(
            z
              .object({
                id: z.number().int(),
                slug: z.string(),
                title: z.string(),
                phaseOrder: z.number().int(),
                difficulty: dsaDifficultySchema,
                pattern: z.string(),
                status: problemStatusSchema,
                bookmarked: z.boolean(),
                attemptCount: z.number().int(),
                notesPreview: z.string(),
              })
              .strict(),
          ),
          facets: z
            .object({
              byDifficulty: z.record(z.string(), z.number().int()),
              byStatus: z.record(z.string(), z.number().int()),
              byPattern: z.record(z.string(), z.number().int()),
            })
            .strict()
            .optional(),
          meta: mcpMetaSchema,
          links: mcpLinksSchema,
        })
        .strict(),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const deps = getDeps();
        const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);

        const q = args.query?.toLowerCase();
        const pat = args.pattern?.toLowerCase();

        const matched = dsaCurriculum.problems.filter((problem) => {
          if (args.phaseOrder !== undefined && problem.phaseOrder !== args.phaseOrder) {
            return false;
          }
          if (args.difficulty !== undefined && problem.difficulty !== args.difficulty) {
            return false;
          }
          if (pat) {
            const matchesPattern =
              problem.pattern.toLowerCase().includes(pat) ||
              (problem.subPattern?.toLowerCase().includes(pat) ?? false);
            if (!matchesPattern) return false;
          }
          if (q) {
            const matchesQuery =
              String(problem.id) === q ||
              problem.title.toLowerCase().includes(q) ||
              problem.slug.toLowerCase().includes(q) ||
              problem.pattern.toLowerCase().includes(q) ||
              (problem.subPattern?.toLowerCase().includes(q) ?? false);
            if (!matchesQuery) return false;
          }
          const progress = getProblemProgress(snapshot, problem.id);
          if (args.status !== undefined && progress.status !== args.status) {
            return false;
          }
          if (args.bookmarked !== undefined && progress.bookmarked !== args.bookmarked) {
            return false;
          }
          return true;
        });

        const total = matched.length;
        const page = matched.slice(args.offset, args.offset + args.limit);
        const nextOffset =
          args.offset + page.length < total ? args.offset + page.length : null;

        const items = page.map((problem) => {
          const progress = getProblemProgress(snapshot, problem.id);
          return {
            id: problem.id,
            slug: problem.slug,
            title: problem.title,
            phaseOrder: problem.phaseOrder,
            difficulty: problem.difficulty,
            pattern: problem.pattern,
            status: progress.status,
            bookmarked: progress.bookmarked,
            attemptCount: progress.attemptCount,
            notesPreview: truncateNotes(progress.personalNotes, 120),
          };
        });

        let facets:
          | {
              byDifficulty: Record<string, number>;
              byStatus: Record<string, number>;
              byPattern: Record<string, number>;
            }
          | undefined;

        if (args.includeFacets) {
          const byDifficulty: Record<string, number> = {};
          const byStatus: Record<string, number> = {};
          const byPattern: Record<string, number> = {};
          for (const problem of matched) {
            const progress = getProblemProgress(snapshot, problem.id);
            byDifficulty[problem.difficulty] = (byDifficulty[problem.difficulty] ?? 0) + 1;
            byStatus[progress.status] = (byStatus[progress.status] ?? 0) + 1;
            byPattern[problem.pattern] = (byPattern[problem.pattern] ?? 0) + 1;
          }
          facets = { byDifficulty, byStatus, byPattern };
        }

        const payload = {
          total,
          limit: args.limit,
          offset: args.offset,
          nextOffset,
          items,
          ...(facets ? { facets } : {}),
          meta: buildMeta(deps),
          links: buildLinks(deps.config.webBaseUrl, { phaseOrder: args.phaseOrder }),
        };

        const lines = [
          `Matched ${total} problem(s) (showing ${items.length}, offset=${args.offset}, nextOffset=${nextOffset ?? "null"})`,
          ...items
            .slice(0, 12)
            .map(
              (p) =>
                `- #${p.id} ${p.title} [${p.difficulty}] (${p.pattern}) — ${p.status}${p.bookmarked ? " ★" : ""}`,
            ),
          items.length > 12 ? `...and ${items.length - 12} more in structuredContent.` : "",
        ].filter(Boolean);

        return toolSuccess(formatLines(lines), payload);
      } catch (error) {
        return mapServiceError(error);
      }
    },
  );

  // -------------------------------------------------------------------------
  // 5. dsa_get_problem
  // -------------------------------------------------------------------------
  server.registerTool(
    "dsa_get_problem",
    {
      title: "Get DSA Problem Details",
      description:
        "Use when retrieving full details, hints, complexity, user progress, recent attempts, and up to 5 same-pattern problems for one problem. Don't use for bulk filtering across problems.",
      inputSchema: z
        .object({
          problem: z.union([
            z.number().int().min(1).max(180),
            z.string().trim().min(1),
          ]),
        })
        .strict(),
      outputSchema: z
        .object({
          problem: z
            .object({
              id: z.number().int(),
              slug: z.string(),
              title: z.string(),
              phaseOrder: z.number().int(),
              orderInPhase: z.number().int(),
              url: z.string(),
              difficulty: dsaDifficultySchema,
              isPremium: z.boolean(),
              pattern: z.string(),
              subPattern: z.string().nullable(),
              optimalTime: z.string(),
              optimalSpace: z.string(),
              hints: z.array(z.string()),
              keyInsight: z.string(),
              approachSteps: z.array(z.string()),
              relatedProblemIds: z.array(z.number().int()),
              resources: z.array(
                z
                  .object({
                    id: z.string(),
                    title: z.string(),
                    url: z.string(),
                    kind: dsaResourceKindSchema,
                    source: z.string().optional(),
                  })
                  .strict(),
              ),
            })
            .strict(),
          progress: userProblemProgressSchema,
          recentAttempts: z.array(
            z
              .object({
                id: z.string(),
                attemptedAt: z.string(),
                statusAfter: problemStatusSchema,
                durationMinutes: z.number().int(),
                usedHint: z.boolean(),
                passedAllTests: z.boolean(),
                language: z.string(),
              })
              .strict(),
          ),
          samePatternProblems: z.array(
            z
              .object({
                id: z.number().int(),
                slug: z.string(),
                title: z.string(),
                difficulty: dsaDifficultySchema,
                status: problemStatusSchema,
              })
              .strict(),
          ),
          meta: mcpMetaSchema,
          links: mcpLinksSchema,
        })
        .strict(),
      annotations: READ_ONLY_ANNOTATIONS,
    },
    async (args) => {
      try {
        const deps = getDeps();
        const resolved = resolveProblem(args.problem);
        if (!resolved.ok) {
          return toolError(
            "NOT_FOUND",
            `Problem "${String(args.problem)}" was not found.`,
            "Provide a numeric ID (1-180), slug (e.g. 'two-sum'), or exact title.",
            resolved.suggestions,
          );
        }

        const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
        const { problem } = resolved;
        const progress = getProblemProgress(snapshot, problem.id);

        const recentAttempts = snapshot.problemAttempts
          .filter((a) => a.problemId === problem.id)
          .slice(0, 5)
          .map((a) => ({
            id: a.id,
            attemptedAt: a.attemptedAt,
            statusAfter: a.statusAfter,
            durationMinutes: a.durationMinutes,
            usedHint: a.usedHint,
            passedAllTests: a.passedAllTests,
            language: a.language,
          }));

        const targetPattern = problem.pattern.toLowerCase();
        const samePatternProblems = dsaCurriculum.problems
          .filter((p) => p.id !== problem.id && p.pattern.toLowerCase() === targetPattern)
          .slice(0, 5)
          .map((p) => ({
            id: p.id,
            slug: p.slug,
            title: p.title,
            difficulty: p.difficulty,
            status: getProblemProgress(snapshot, p.id).status,
          }));

        const payload = {
          problem: {
            id: problem.id,
            slug: problem.slug,
            title: problem.title,
            phaseOrder: problem.phaseOrder,
            orderInPhase: problem.orderInPhase,
            url: problem.url,
            difficulty: problem.difficulty,
            isPremium: problem.isPremium,
            pattern: problem.pattern,
            subPattern: problem.subPattern ?? null,
            optimalTime: problem.optimalTime,
            optimalSpace: problem.optimalSpace,
            hints: problem.hints,
            keyInsight: problem.keyInsight,
            approachSteps: problem.approachSteps,
            relatedProblemIds: problem.relatedProblemIds,
            resources: problem.resources,
          },
          progress,
          recentAttempts,
          samePatternProblems,
          meta: buildMeta(deps),
          links: buildLinks(deps.config.webBaseUrl, {
            problemId: problem.id,
            phaseOrder: problem.phaseOrder,
          }),
        };

        const lines = [
          `#${problem.id} ${problem.title} (${problem.slug}) [${problem.difficulty}]`,
          `Phase ${problem.phaseOrder} | Pattern: ${problem.pattern} | Optimal: ${problem.optimalTime} / ${problem.optimalSpace}`,
          `Status: ${progress.status} | Attempts: ${progress.attemptCount} | Revisions: ${progress.revisionCount} | Bookmarked: ${progress.bookmarked}`,
          `Key insight: ${problem.keyInsight}`,
          `Hints: ${problem.hints.length} | Steps: ${problem.approachSteps.length} | Next review: ${progress.nextReviewAt ?? "none"}`,
          samePatternProblems.length > 0
            ? `Same pattern: ${samePatternProblems.map((p) => `#${p.id} ${p.title}`).join(", ")}`
            : "Same pattern: none",
        ];

        return toolSuccess(formatLines(lines), payload);
      } catch (error) {
        return mapServiceError(error);
      }
    },
  );

  // -------------------------------------------------------------------------
  // 6. dsa_update_problem
  // -------------------------------------------------------------------------
  const problemChangeSchema = z
    .object({
      field: z.string(),
      from: z.unknown(),
      to: z.unknown(),
    })
    .strict();

  server.registerTool(
    "dsa_update_problem",
    {
      title: "Update DSA Problem Progress",
      description:
        "Use when updating problem status, solvedAt (idempotent), personalNotes, codeSnippet (<=50k chars), or bookmark, with dryRun preview and automatic dailyActivity/streak/first-revision scheduling. Don't use for logging spaced-repetition review outcomes (use dsa_record_revision).",
      inputSchema: z
        .object({
          problem: z.union([
            z.number().int().min(1).max(180),
            z.string().trim().min(1),
          ]),
          status: problemStatusSchema.optional(),
          solvedAt: isoDateTimeSchema.optional(),
          usedHints: z.boolean().optional(),
          personalNotes: z.string().max(20_000).optional(),
          codeSnippet: z.string().max(50_000).optional(),
          bookmarked: z.boolean().optional(),
          dryRun: z.boolean().default(false),
          expectedUpdatedAt: isoDateTimeSchema.optional(),
        })
        .strict(),
      outputSchema: z
        .object({
          dryRun: z.boolean(),
          applied: z.boolean(),
          problem: z
            .object({
              id: z.number().int(),
              slug: z.string(),
              title: z.string(),
            })
            .strict(),
          changes: z.array(problemChangeSchema),
          progress: userProblemProgressSchema,
          streak: z
            .object({
              currentStreak: z.number().int(),
              longestStreak: z.number().int(),
              activeDaysTotal: z.number().int(),
            })
            .strict(),
          updatedAt: z.string(),
          meta: mcpMetaSchema,
          links: mcpLinksSchema,
        })
        .strict(),
      annotations: MUTATING_IDEMPOTENT_ANNOTATIONS,
    },
    async (args) => {
      try {
        const deps = getDeps();
        const resolved = resolveProblem(args.problem);
        if (!resolved.ok) {
          return toolError(
            "NOT_FOUND",
            `Problem "${String(args.problem)}" was not found.`,
            "Provide a numeric ID (1-180), slug, or exact title.",
            resolved.suggestions,
          );
        }

        const { problem } = resolved;
        if (
          args.solvedAt !== undefined &&
          (args.status === "unseen" || args.status === "attempted")
        ) {
          return toolError(
            "INVALID_INPUT",
            `Cannot combine solvedAt with non-solved status "${args.status}".`,
            "Omit solvedAt or use a solved status (solved_with_help, solved_clean, mastered).",
          );
        }

        const now = deps.clock.now();
        const currentSnapshot = await getDSASnapshotForOwner(deps.config.ownerId);
        const prev = getProblemProgress(currentSnapshot, problem.id);

        if (
          args.expectedUpdatedAt &&
          currentSnapshot.updatedAt !== args.expectedUpdatedAt
        ) {
          return toolError(
            "CONFLICT",
            `Snapshot updatedAt mismatch: expected ${args.expectedUpdatedAt}, found ${currentSnapshot.updatedAt}.`,
            "Re-read the problem or snapshot and retry.",
          );
        }

        const wasSolved = isProblemSolved(prev.status);
        let nextStatus: ProblemStatus = args.status ?? prev.status;
        if (args.status === undefined && args.solvedAt !== undefined) {
          if (prev.status === "mastered") {
            nextStatus = "mastered";
          } else if (args.usedHints !== undefined) {
            nextStatus = args.usedHints ? "solved_with_help" : "solved_clean";
          } else if (!wasSolved) {
            nextStatus = "solved_clean";
          }
        }

        const isNewlySolved = !wasSolved && isProblemSolved(nextStatus);
        const solveDate = args.solvedAt ? new Date(args.solvedAt) : now;
        const nextFirstSolvedAt =
          prev.firstSolvedAt ?? (isNewlySolved ? solveDate.toISOString() : null);
        const nextReviewAtPreview =
          prev.nextReviewAt ??
          (isNewlySolved
            ? new Date(solveDate.getTime() + 86_400_000).toISOString()
            : null);

        const nextNotes = args.personalNotes ?? prev.personalNotes;
        const nextCode = args.codeSnippet ?? prev.codeSnippet;
        const nextBookmarked = args.bookmarked ?? prev.bookmarked;

        const changes: Array<{ field: string; from: unknown; to: unknown }> = [];
        if (prev.status !== nextStatus) {
          changes.push({ field: "status", from: prev.status, to: nextStatus });
        }
        if (prev.firstSolvedAt !== nextFirstSolvedAt) {
          changes.push({
            field: "firstSolvedAt",
            from: prev.firstSolvedAt,
            to: nextFirstSolvedAt,
          });
        }
        if (prev.nextReviewAt !== nextReviewAtPreview) {
          changes.push({
            field: "nextReviewAt",
            from: prev.nextReviewAt,
            to: nextReviewAtPreview,
          });
        }
        if (prev.personalNotes !== nextNotes) {
          changes.push({
            field: "personalNotes",
            from: truncateNotes(prev.personalNotes, 60),
            to: truncateNotes(nextNotes, 60),
          });
        }
        if (prev.codeSnippet !== nextCode) {
          changes.push({
            field: "codeSnippet",
            from: `${prev.codeSnippet.length} chars`,
            to: `${nextCode.length} chars`,
          });
        }
        if (prev.bookmarked !== nextBookmarked) {
          changes.push({
            field: "bookmarked",
            from: prev.bookmarked,
            to: nextBookmarked,
          });
        }

        if (args.dryRun || changes.length === 0) {
          const previewProgress = {
            ...prev,
            status: nextStatus,
            firstSolvedAt: nextFirstSolvedAt,
            nextReviewAt: nextReviewAtPreview,
            intervalDays:
              prev.intervalDays === 0 && isNewlySolved ? 1 : prev.intervalDays,
            personalNotes: nextNotes,
            codeSnippet: nextCode,
            bookmarked: nextBookmarked,
          };
          const streak = calculateDSAStreak(currentSnapshot.dailyActivity, now);
          const payload = {
            dryRun: args.dryRun,
            applied: false,
            problem: { id: problem.id, slug: problem.slug, title: problem.title },
            changes,
            progress: previewProgress,
            streak,
            updatedAt: currentSnapshot.updatedAt,
            meta: buildMeta(deps),
            links: buildLinks(deps.config.webBaseUrl, {
              problemId: problem.id,
              phaseOrder: problem.phaseOrder,
            }),
          };
          const lines = [
            `${args.dryRun ? "[DRY RUN] " : ""}#${problem.id} ${problem.title}: ${changes.length} change(s)`,
            ...changes.slice(0, 8).map((c) => `- ${c.field}: ${String(c.from)} -> ${String(c.to)}`),
            changes.length === 0 ? "No changes needed (already up to date)." : "",
          ].filter(Boolean);
          return toolSuccess(formatLines(lines), payload);
        }

        let updatedSnapshot = currentSnapshot;
        if (isNewlySolved) {
          updatedSnapshot = await logDSAProblemAttempt(
            {
              problemId: problem.id,
              passedAllTests: true,
              usedHint: args.usedHints ?? nextStatus === "solved_with_help",
              durationMinutes: 0,
              notes: args.personalNotes,
              now: solveDate,
            },
            {
              ownerId: deps.config.ownerId,
              now: solveDate,
              expectedUpdatedAt: args.expectedUpdatedAt,
            },
          );
        }

        const needsMetaUpdate =
          !isNewlySolved ||
          nextStatus === "mastered" ||
          args.codeSnippet !== undefined ||
          args.bookmarked !== undefined ||
          args.personalNotes !== undefined;

        if (needsMetaUpdate) {
          updatedSnapshot = await updateDSAProblemMeta(
            problem.id,
            {
              status: nextStatus,
              personalNotes: args.personalNotes,
              codeSnippet: args.codeSnippet,
              bookmarked: args.bookmarked,
            },
            {
              ownerId: deps.config.ownerId,
              now,
              expectedUpdatedAt: isNewlySolved
                ? updatedSnapshot.updatedAt
                : args.expectedUpdatedAt,
            },
          );
        }

        const finalProgress = getProblemProgress(updatedSnapshot, problem.id);
        const streak = calculateDSAStreak(updatedSnapshot.dailyActivity, now);

        const payload = {
          dryRun: false,
          applied: true,
          problem: { id: problem.id, slug: problem.slug, title: problem.title },
          changes,
          progress: finalProgress,
          streak,
          updatedAt: updatedSnapshot.updatedAt,
          meta: buildMeta(deps),
          links: buildLinks(deps.config.webBaseUrl, {
            problemId: problem.id,
            phaseOrder: problem.phaseOrder,
          }),
        };

        const lines = [
          `Updated #${problem.id} ${problem.title} (${changes.length} change(s))`,
          ...changes.slice(0, 8).map((c) => `- ${c.field}: ${String(c.from)} -> ${String(c.to)}`),
          `Streak: ${streak.currentStreak}d | Next review: ${finalProgress.nextReviewAt ?? "none"}`,
        ];

        return toolSuccess(formatLines(lines), payload);
      } catch (error) {
        return mapServiceError(error);
      }
    },
  );
}

export { dsaProblemById };
