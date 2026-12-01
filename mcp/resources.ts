import {
  ResourceTemplate,
  type McpServer,
} from "@modelcontextprotocol/sdk/server/mcp.js";

import {
  dsaCurriculum,
  getDSAPhaseById,
  getDSAProblemById,
  getDSAProblemBySlug,
  getDSATopicById,
  getDSATopicBySlug,
} from "@/content/dsa";
import {
  calculateDSAStreak,
  calculateOverallProgress,
  calculateTopicProgress,
  getProblemProgress,
} from "@/lib/dsa/progress";
import { calculateDSAReadiness } from "@/lib/dsa/readiness";
import { getDSASnapshotForOwner } from "@/lib/dsa/service";
import type { Clock, MCPRuntimeConfig } from "./runtime";

export interface DSAResourceDeps {
  clock: Clock;
  config: MCPRuntimeConfig;
}

function jsonResourceResult(uri: URL, data: unknown) {
  return {
    contents: [
      {
        uri: uri.href,
        mimeType: "application/json",
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

function normalizeVariable(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? "").trim();
  return (value ?? "").trim();
}

/**
 * Registers static read-only JSON resources and URI templates for the DSA curriculum and user state.
 */
export function registerDSAResources(
  server: McpServer,
  getDeps: () => DSAResourceDeps,
): void {
  server.registerResource(
    "curriculum-summary",
    "dsa://curriculum/summary",
    {
      title: "DSA Curriculum Summary",
      description:
        "Overview of all 19 DSA phases, topics, and problem counts across the 180-problem curriculum.",
      mimeType: "application/json",
    },
    async (uri) => {
      const totalEstimatedWeeks = dsaCurriculum.phases.reduce(
        (sum, phase) => sum + phase.estimatedWeeks,
        0,
      );

      return jsonResourceResult(uri, {
        version: dsaCurriculum.version,
        totalPhases: dsaCurriculum.phases.length,
        totalProblems: dsaCurriculum.problems.length,
        totalEstimatedWeeks,
        phases: dsaCurriculum.phases.map((phase) => ({
          id: phase.id,
          order: phase.order,
          title: phase.title,
          subtitle: phase.subtitle,
          estimatedWeeks: phase.estimatedWeeks,
          topicCount: phase.topics.length,
          problemCount: phase.problemIds.length,
          lessonId: phase.lesson.id,
          lessonTitle: phase.lesson.title,
          topics: phase.topics.map((topic) => ({
            id: topic.id,
            order: topic.order,
            title: topic.title,
          })),
        })),
      });
    },
  );

  server.registerResource(
    "progress-snapshot",
    "dsa://progress/snapshot",
    {
      title: "DSA Progress Snapshot",
      description:
        "Current user progress summary, overall completion, difficulty breakdown, and study streak.",
      mimeType: "application/json",
    },
    async (uri) => {
      const deps = getDeps();
      const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
      const overall = calculateOverallProgress(dsaCurriculum, snapshot);
      const streak = calculateDSAStreak(snapshot.dailyActivity, deps.clock.now());

      return jsonResourceResult(uri, {
        ownerId: deps.config.ownerId,
        storeMode: deps.config.storeMode,
        asOf: deps.clock.now().toISOString(),
        timezone: deps.config.timezone,
        updatedAt: snapshot.updatedAt,
        overall,
        streak,
        counts: {
          problemProgressEntries: Object.keys(snapshot.problems).length,
          problemAttempts: snapshot.problemAttempts.length,
          revisionAttempts: snapshot.revisionAttempts.length,
          lessonsTracked: Object.keys(snapshot.lessons).length,
          mockInterviews: snapshot.mockInterviews.length,
        },
      });
    },
  );

  server.registerResource(
    "readiness-weak-areas",
    "dsa://readiness/weak-areas",
    {
      title: "DSA Readiness & Weak Areas",
      description:
        "Interview readiness score, 5-component breakdown, weak categories, and milestone progress.",
      mimeType: "application/json",
    },
    async (uri) => {
      const deps = getDeps();
      const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
      const readiness = calculateDSAReadiness(dsaCurriculum, snapshot);

      return jsonResourceResult(uri, {
        ownerId: deps.config.ownerId,
        asOf: deps.clock.now().toISOString(),
        overallScore: readiness.overallScore,
        band: readiness.band,
        breakdown: readiness.breakdown,
        weakAreas: readiness.weakAreas,
        categories: readiness.categories,
        milestones: readiness.milestones,
      });
    },
  );

  server.registerResource(
    "settings",
    "dsa://settings",
    {
      title: "DSA Study Goal Settings & Runtime",
      description:
        "Current study goal targets, preferred language, interview focus, and MCP runtime store settings.",
      mimeType: "application/json",
    },
    async (uri) => {
      const deps = getDeps();
      const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);

      return jsonResourceResult(uri, {
        ownerId: deps.config.ownerId,
        storeMode: deps.config.storeMode,
        timezone: deps.config.timezone,
        webBaseUrl: deps.config.webBaseUrl,
        sandboxConfigured: deps.config.sandboxConfigured,
        settings: snapshot.settings,
      });
    },
  );

  const allTopics = dsaCurriculum.phases.flatMap((phase) =>
    phase.topics.map((topic) => ({ topic, phase })),
  );

  server.registerResource(
    "topic-detail",
    new ResourceTemplate("dsa://topics/{topicId}", {
      list: async () => ({
        resources: allTopics.map(({ topic, phase }) => ({
          uri: `dsa://topics/${topic.id}`,
          name: topic.id,
          title: `Phase ${phase.order}: ${topic.title}`,
          description: topic.summary,
          mimeType: "application/json",
        })),
      }),
      complete: {
        topicId: (value) => {
          const query = value.trim().toLowerCase();
          return allTopics
            .map(({ topic }) => topic.id)
            .filter((id) => !query || id.toLowerCase().includes(query))
            .slice(0, 25);
        },
      },
    }),
    {
      title: "DSA Topic Detail",
      description:
        "Detailed topic metadata, subtopics, parent phase info, progress summary, and phase problems.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const topicId = normalizeVariable(variables.topicId);
      const topic =
        getDSATopicById(topicId) ?? getDSATopicBySlug(topicId.toLowerCase());
      if (!topic) {
        throw new Error(`Topic not found: ${topicId}`);
      }

      const phase = getDSAPhaseById(topic.phaseId);
      const deps = getDeps();
      const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
      const progress = phase
        ? calculateTopicProgress(topic, phase, dsaCurriculum.problems, snapshot)
        : null;

      const phaseProblemIds = new Set(phase?.problemIds ?? []);
      const problems = dsaCurriculum.problems
        .filter((problem) => phaseProblemIds.has(problem.id))
        .map((problem) => ({
          id: problem.id,
          slug: problem.slug,
          title: problem.title,
          difficulty: problem.difficulty,
          pattern: problem.pattern,
          status: getProblemProgress(snapshot, problem.id).status,
        }));

      return jsonResourceResult(uri, {
        topic,
        phase: phase
          ? {
              id: phase.id,
              order: phase.order,
              title: phase.title,
              subtitle: phase.subtitle,
              lessonId: phase.lesson.id,
              lessonTitle: phase.lesson.title,
            }
          : null,
        progress,
        problems,
      });
    },
  );

  server.registerResource(
    "problem-detail",
    new ResourceTemplate("dsa://problems/{problemId}", {
      list: async () => ({
        resources: dsaCurriculum.problems.map((problem) => ({
          uri: `dsa://problems/${problem.id}`,
          name: problem.slug,
          title: `#${problem.id} ${problem.title} (${problem.difficulty})`,
          description: `${problem.pattern} — Phase ${problem.phaseOrder}`,
          mimeType: "application/json",
        })),
      }),
      complete: {
        problemId: (value) => {
          const query = value.trim().toLowerCase();
          return dsaCurriculum.problems
            .filter(
              (p) =>
                !query ||
                String(p.id).startsWith(query) ||
                p.slug.includes(query),
            )
            .slice(0, 25)
            .map((p) => String(p.id));
        },
      },
    }),
    {
      title: "DSA Problem Detail",
      description:
        "Full problem metadata, complexity targets, hints, approach steps, and current user progress.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const rawId = normalizeVariable(variables.problemId);
      const problem = /^\d+$/.test(rawId)
        ? getDSAProblemById(Number(rawId))
        : getDSAProblemBySlug(rawId.toLowerCase());
      if (!problem) {
        throw new Error(`Problem not found: ${rawId}`);
      }

      const deps = getDeps();
      const snapshot = await getDSASnapshotForOwner(deps.config.ownerId);
      const progress = getProblemProgress(snapshot, problem.id);
      const baseUrl = deps.config.webBaseUrl.replace(/\/+$/, "");

      return jsonResourceResult(uri, {
        problem,
        progress,
        webUrl: `${baseUrl}/problems/${problem.id}`,
      });
    },
  );
}
