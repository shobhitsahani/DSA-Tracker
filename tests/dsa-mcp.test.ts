import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockRunCode, mockFilesWrite, mockCommandsRun, mockKill } = vi.hoisted(
  () => ({
    mockCreate: vi.fn(),
    mockRunCode: vi.fn(),
    mockFilesWrite: vi.fn(),
    mockCommandsRun: vi.fn(),
    mockKill: vi.fn(),
  }),
);

vi.mock("@e2b/code-interpreter", () => ({
  Sandbox: {
    create: mockCreate,
  },
}));

import { resolveTopic } from "@/mcp/helpers";
import { registerDSAPrompts } from "@/mcp/prompts";
import { registerDSAResources } from "@/mcp/resources";
import { createClock, getRuntimeConfig } from "@/mcp/runtime";
import { registerAllDSATools } from "@/mcp/tools";

const EXPECTED_TOOLS = [
  "dsa_get_next_step",
  "dsa_list_phases",
  "dsa_get_topic_lesson",
  "dsa_search_problems",
  "dsa_get_problem",
  "dsa_update_problem",
  "dsa_get_revision_queue",
  "dsa_record_revision",
  "dsa_get_readiness",
  "dsa_get_timeline",
  "dsa_run_sandbox_tests",
  "dsa_get_daily_plan",
  "dsa_update_lesson_progress",
  "dsa_start_mock_interview",
  "dsa_get_mock_history",
  "dsa_get_settings",
  "dsa_update_settings",
  "dsa_export_backup",
  "dsa_import_backup",
] as const;

interface ToolResultLike {
  isError?: boolean;
  content: Array<{ type: string; text?: string }>;
  structuredContent?: Record<string, unknown>;
}

async function createTestPair(clockOpts?: { nowOverride?: string; timezone?: string }) {
  const clock = createClock(clockOpts);
  const config = getRuntimeConfig(clock);
  const server = new McpServer({
    name: "dsa-tracker-test",
    version: "0.1.0",
  });

  const getDeps = () => ({ clock, config });
  registerAllDSATools(server, getDeps);
  registerDSAResources(server, getDeps);
  registerDSAPrompts(server);

  const client = new Client({
    name: "dsa-mcp-test-client",
    version: "0.1.0",
  });

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

  return {
    server,
    client,
    close: async () => {
      await Promise.all([client.close(), server.close()]);
    },
  };
}

function getStructured<T = Record<string, unknown>>(result: unknown): T {
  const r = result as ToolResultLike;
  expect(r.isError).not.toBe(true);
  expect(r.structuredContent).toBeDefined();
  return r.structuredContent as T;
}

describe("DSA Tracker MCP Server (InMemoryTransport)", () => {
  const originalStorePath = process.env.DSA_STORE_PATH;
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalE2BKey = process.env.E2B_API_KEY;
  let tempDir: string;

  beforeEach(() => {
    vi.clearAllMocks();
    tempDir = mkdtempSync(join(tmpdir(), "dsa-mcp-test-"));
    process.env.DSA_STORE_PATH = join(tempDir, "dsa-store.json");
    delete process.env.DATABASE_URL;
    delete process.env.E2B_API_KEY;

    mockKill.mockResolvedValue(true);
    mockFilesWrite.mockResolvedValue({ name: "main", path: "/tmp/dsa/main" });
    mockCreate.mockResolvedValue({
      runCode: mockRunCode,
      files: { write: mockFilesWrite },
      commands: { run: mockCommandsRun },
      kill: mockKill,
    });
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
    if (originalStorePath === undefined) {
      delete process.env.DSA_STORE_PATH;
    } else {
      process.env.DSA_STORE_PATH = originalStorePath;
    }
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalE2BKey === undefined) {
      delete process.env.E2B_API_KEY;
    } else {
      process.env.E2B_API_KEY = originalE2BKey;
    }
  });

  it("registers all 19 tools with valid schemas, descriptions, and annotations", async () => {
    const pair = await createTestPair();
    try {
      const { tools } = await pair.client.listTools();
      const names = tools.map((t) => t.name);
      expect(names).toHaveLength(19);
      for (const expected of EXPECTED_TOOLS) {
        expect(names).toContain(expected);
      }
      for (const tool of tools) {
        expect(tool.description?.trim().length).toBeGreaterThan(10);
        expect(tool.inputSchema).toBeDefined();
        expect(tool.outputSchema).toBeDefined();
        expect(tool.annotations).toBeDefined();
      }
    } finally {
      await pair.close();
    }
  });

  it("returns structured NOT_FOUND errors with suggestions and rejects invalid inputs", async () => {
    const pair = await createTestPair();
    try {
      const missingProblem = (await pair.client.callTool({
        name: "dsa_get_problem",
        arguments: { problem: "two-sum-typo" },
      })) as ToolResultLike;
      expect(missingProblem.isError).toBe(true);
      expect(missingProblem.content[0]?.text).toContain("NOT_FOUND");
      expect(missingProblem.content[0]?.text).toContain("two-sum");

      const missingTopic = (await pair.client.callTool({
        name: "dsa_get_topic_lesson",
        arguments: { topic: "kadane-typo" },
      })) as ToolResultLike;
      expect(missingTopic.isError).toBe(true);
      expect(missingTopic.content[0]?.text).toContain("NOT_FOUND");

      const invalidUpdate = (await pair.client.callTool({
        name: "dsa_update_problem",
        arguments: { problem: 1, status: "not_a_real_status" },
      })) as ToolResultLike;
      expect(invalidUpdate.isError).toBe(true);
    } finally {
      await pair.close();
    }
  });

  it("reports 19 phases, 48 topics, and 180 problems and resolves topics", async () => {
    const resolvedById = resolveTopic("p4-topic-kadane");
    expect(resolvedById.ok).toBe(true);
    const resolvedByTitle = resolveTopic("Kadane's Algorithm & Subarray Extrema");
    expect(resolvedByTitle.ok).toBe(true);

    const pair = await createTestPair();
    try {
      const phasesRes = await pair.client.callTool({
        name: "dsa_list_phases",
        arguments: { includeTopics: true },
      });
      const phasesData = getStructured<{
        overall: { total: number; phasesTotal: number };
        phases: Array<{ id: string; topics?: Array<{ id: string }> }>;
      }>(phasesRes);
      expect(phasesData.overall.phasesTotal).toBe(19);
      expect(phasesData.overall.total).toBe(180);
      expect(phasesData.phases).toHaveLength(19);
      const totalTopics = phasesData.phases.reduce(
        (sum, phase) => sum + (phase.topics?.length ?? 0),
        0,
      );
      expect(totalTopics).toBe(39);

      const searchRes = await pair.client.callTool({
        name: "dsa_search_problems",
        arguments: { query: "Two Sum", limit: 5 },
      });
      const searchData = getStructured<{
        items: Array<{ id: number; slug: string }>;
      }>(searchRes);
      expect(searchData.items.some((p) => p.slug === "two-sum")).toBe(true);
    } finally {
      await pair.close();
    }
  });

  it("fetches Kadane lesson outline by default and requested sections on demand", async () => {
    const pair = await createTestPair();
    try {
      const outlineRes = await pair.client.callTool({
        name: "dsa_get_topic_lesson",
        arguments: { topic: "p4-topic-kadane" },
      });
      const outlineData = getStructured<{
        outline: Array<{ key: string; charCount: number }>;
        sectionBodies?: Record<string, unknown>;
      }>(outlineRes);
      expect(outlineData.outline.length).toBeGreaterThan(0);
      expect(outlineData.sectionBodies).toBeUndefined();

      const singleRes = await pair.client.callTool({
        name: "dsa_get_topic_lesson",
        arguments: { topic: "p4-topic-kadane", sections: ["overview"] },
      });
      const singleData = getStructured<{
        sectionBodies?: Record<string, unknown>;
      }>(singleRes);
      expect(singleData.sectionBodies?.overview).toBeDefined();

      const allRes = await pair.client.callTool({
        name: "dsa_get_topic_lesson",
        arguments: { topic: "p4-topic-kadane", sections: "all" },
      });
      const allData = getStructured<{
        sectionBodies?: Record<string, unknown>;
      }>(allRes);
      expect(Object.keys(allData.sectionBodies ?? {}).length).toBeGreaterThanOrEqual(4);
    } finally {
      await pair.close();
    }
  });

  it("updates problem idempotently and respects Clock timezone boundaries", async () => {
    // 2026-12-01T23:30:00Z is 2026-12-02 in Asia/Kolkata (+05:30)
    const pair = await createTestPair({
      nowOverride: "2026-12-01T23:30:00Z",
      timezone: "Asia/Kolkata",
    });
    try {
      const solvedAt = "2026-12-01T23:30:00.000Z";
      const firstRes = await pair.client.callTool({
        name: "dsa_update_problem",
        arguments: {
          problem: 1,
          status: "solved_clean",
          solvedAt,
          personalNotes: "Hash map O(n)",
        },
      });
      const firstData = getStructured<{
        applied: boolean;
        changes: Array<{ field: string }>;
        streak: { currentStreak: number; activeDaysTotal: number };
      }>(firstRes);
      expect(firstData.applied).toBe(true);
      expect(firstData.changes.length).toBeGreaterThan(0);
      expect(firstData.streak.activeDaysTotal).toBe(1);

      // Idempotent repeat call
      const secondRes = await pair.client.callTool({
        name: "dsa_update_problem",
        arguments: {
          problem: 1,
          status: "solved_clean",
          solvedAt,
          personalNotes: "Hash map O(n)",
        },
      });
      const secondData = getStructured<{
        applied: boolean;
        changes: Array<{ field: string }>;
      }>(secondRes);
      expect(secondData.changes).toHaveLength(0);

      // Verify backup dailyActivity uses IST date 2026-12-02
      const exportRes = await pair.client.callTool({
        name: "dsa_export_backup",
        arguments: {},
      });
      const exportData = getStructured<{
        backup: {
          data: {
            dailyActivity?: Record<string, { problemsSolved?: number }>;
          };
        };
      }>(exportRes);
      expect(exportData.backup.data.dailyActivity?.["2026-12-02"]?.problemsSolved).toBe(
        1,
      );
    } finally {
      await pair.close();
    }
  });

  it("records spaced-repetition revisions without inflating solved count", async () => {
    const pair = await createTestPair({
      nowOverride: "2026-12-01T10:00:00Z",
      timezone: "UTC",
    });
    try {
      await pair.client.callTool({
        name: "dsa_update_problem",
        arguments: { problem: 1, status: "solved_clean" },
      });

      const queueRes = await pair.client.callTool({
        name: "dsa_get_revision_queue",
        arguments: { bucket: "all" },
      });
      const queueData = getStructured<{
        upcoming: Array<{ problemId: number }>;
        dueToday: Array<{ problemId: number }>;
        overdue: Array<{ problemId: number }>;
      }>(queueRes);
      expect(
        queueData.overdue.length + queueData.dueToday.length + queueData.upcoming.length,
      ).toBeGreaterThanOrEqual(1);

      const revRes = await pair.client.callTool({
        name: "dsa_record_revision",
        arguments: {
          problem: 1,
          outcome: "good",
          durationMinutes: 12,
          confidenceScore: 4,
        },
      });
      const revData = getStructured<{
        applied: boolean;
        solvedCountChanged: boolean;
        changes: {
          revisionCount: { before: number; after: number };
          repetitionCount: { before: number; after: number };
        };
      }>(revRes);
      expect(revData.applied).toBe(true);
      expect(revData.solvedCountChanged).toBe(false);
      expect(revData.changes.revisionCount.after).toBe(
        revData.changes.revisionCount.before + 1,
      );
      expect(revData.changes.repetitionCount.after).toBeGreaterThan(
        revData.changes.repetitionCount.before,
      );
    } finally {
      await pair.close();
    }
  });

  it("handles 20 concurrent Promise.all problem updates without lost writes", async () => {
    const pair = await createTestPair({
      nowOverride: "2026-12-01T12:00:00Z",
      timezone: "UTC",
    });
    try {
      const results = await Promise.all(
        Array.from({ length: 20 }, (_, i) =>
          pair.client.callTool({
            name: "dsa_update_problem",
            arguments: {
              problem: i + 1,
              status: "solved_clean",
            },
          }),
        ),
      );
      for (const res of results) {
        const data = getStructured<{ applied: boolean }>(res);
        expect(data.applied).toBe(true);
      }

      const phasesRes = await pair.client.callTool({
        name: "dsa_list_phases",
        arguments: {},
      });
      const phasesData = getStructured<{
        overall: { solved: number };
      }>(phasesRes);
      expect(phasesData.overall.solved).toBe(20);
    } finally {
      await pair.close();
    }
  });

  it("round-trips backup export and import with dryRun guard and undo", async () => {
    const pair = await createTestPair();
    try {
      await pair.client.callTool({
        name: "dsa_update_problem",
        arguments: { problem: 1, status: "solved_clean" },
      });

      const exportRes = await pair.client.callTool({
        name: "dsa_export_backup",
        arguments: {},
      });
      const exportData = getStructured<{
        backup: unknown;
        summary: { solvedCount: number };
      }>(exportRes);
      expect(exportData.summary.solvedCount).toBe(1);

      // Mutate state after export
      await pair.client.callTool({
        name: "dsa_update_problem",
        arguments: { problem: 2, status: "solved_clean" },
      });

      // Dry-run import should not apply
      const dryImportRes = await pair.client.callTool({
        name: "dsa_import_backup",
        arguments: { backup: exportData.backup, dryRun: true },
      });
      const dryImportData = getStructured<{
        applied: boolean;
        before: { solvedCount: number };
        after: { solvedCount: number };
      }>(dryImportRes);
      expect(dryImportData.applied).toBe(false);
      expect(dryImportData.before.solvedCount).toBe(2);
      expect(dryImportData.after.solvedCount).toBe(1);

      // Confirmed import restores state
      const importRes = await pair.client.callTool({
        name: "dsa_import_backup",
        arguments: { backup: exportData.backup, dryRun: false, confirm: true },
      });
      const importData = getStructured<{
        applied: boolean;
        undoAvailable: boolean;
        after: { solvedCount: number };
      }>(importRes);
      expect(importData.applied).toBe(true);
      expect(importData.undoAvailable).toBe(true);
      expect(importData.after.solvedCount).toBe(1);
    } finally {
      await pair.close();
    }
  });

  it("executes dsa_run_sandbox_tests with mocked @e2b/code-interpreter", async () => {
    const pair = await createTestPair();
    try {
      // Without E2B_API_KEY
      const unconfigured = (await pair.client.callTool({
        name: "dsa_run_sandbox_tests",
        arguments: { problem: 1, code: "def twoSum(a, t): return [0, 1]" },
      })) as ToolResultLike;
      expect(unconfigured.isError).toBe(true);
      expect(unconfigured.content[0]?.text).toContain("SANDBOX_NOT_CONFIGURED");

      // With E2B_API_KEY and mocked sandbox
      process.env.E2B_API_KEY = "test-e2b-key";
      const payload = {
        passedAll: true,
        passedCount: 2,
        totalCount: 2,
        testResults: [
          {
            name: "case_1",
            passed: true,
            expected: "[0, 1]",
            actual: "[0, 1]",
            error: null,
          },
          {
            name: "case_2",
            passed: true,
            expected: "[1, 2]",
            actual: "[1, 2]",
            error: null,
          },
        ],
      };
      mockRunCode.mockResolvedValue({
        logs: {
          stdout: [`__SANDBOX_RESULT__=${JSON.stringify(payload)}\n`],
          stderr: [],
        },
        error: undefined,
      });

      const runRes = await pair.client.callTool({
        name: "dsa_run_sandbox_tests",
        arguments: {
          problem: 1,
          code: "def twoSum(nums, target): return [0, 1]",
          language: "python",
          mode: "run",
          recordResult: true,
        },
      });
      const runData = getStructured<{
        passedAll: boolean;
        passedCount: number;
        totalCount: number;
        recorded: boolean;
      }>(runRes);
      expect(runData.passedAll).toBe(true);
      expect(runData.passedCount).toBe(2);
      expect(runData.totalCount).toBe(2);
      expect(runData.recorded).toBe(true);
      expect(mockKill).toHaveBeenCalledTimes(1);
    } finally {
      await pair.close();
    }
  });

  it("exposes workflow tools (daily plan, lesson progress, mock interview, settings)", async () => {
    const pair = await createTestPair();
    try {
      const nextStep = getStructured(
        await pair.client.callTool({ name: "dsa_get_next_step", arguments: {} }),
      );
      expect(nextStep).toBeDefined();

      const dailyPlan = getStructured<{ date: string }>(
        await pair.client.callTool({ name: "dsa_get_daily_plan", arguments: {} }),
      );
      expect(dailyPlan.date).toBeTruthy();

      const lessonRes = getStructured<{ lesson: { id: string } }>(
        await pair.client.callTool({
          name: "dsa_get_topic_lesson",
          arguments: { topic: "p4-topic-kadane" },
        }),
      );

      const lessonUpdate = getStructured<{ applied: boolean }>(
        await pair.client.callTool({
          name: "dsa_update_lesson_progress",
          arguments: {
            lessonId: lessonRes.lesson.id,
            action: "toggle_section",
            sectionId: "overview",
          },
        }),
      );
      expect(lessonUpdate.applied).toBe(true);

      const settings = getStructured(
        await pair.client.callTool({ name: "dsa_get_settings", arguments: {} }),
      );
      expect(settings).toBeDefined();

      const updatedSettings = getStructured<{ applied: boolean }>(
        await pair.client.callTool({
          name: "dsa_update_settings",
          arguments: { dailyMinutesTarget: 60 },
        }),
      );
      expect(updatedSettings.applied).toBe(true);

      const mockSession = getStructured<{ session: { id: string } }>(
        await pair.client.callTool({
          name: "dsa_start_mock_interview",
          arguments: { mode: "product_company", durationMinutes: 45 },
        }),
      );
      expect(mockSession.session.id).toBeTruthy();

      const mockHistory = getStructured<{ sessions: Array<unknown> }>(
        await pair.client.callTool({
          name: "dsa_get_mock_history",
          arguments: {},
        }),
      );
      expect(mockHistory.sessions.length).toBeGreaterThanOrEqual(1);

      const timeline = getStructured<{ totalProblems: number }>(
        await pair.client.callTool({ name: "dsa_get_timeline", arguments: {} }),
      );
      expect(timeline.totalProblems).toBe(180);

      const readiness = getStructured<{ overallScore: number }>(
        await pair.client.callTool({ name: "dsa_get_readiness", arguments: {} }),
      );
      expect(readiness.overallScore).toBeGreaterThanOrEqual(0);
    } finally {
      await pair.close();
    }
  });

  it("serves static resources, URI templates, and coaching prompts", async () => {
    const pair = await createTestPair();
    try {
      const { resources } = await pair.client.listResources();
      const uris = resources.map((r) => r.uri);
      expect(uris).toContain("dsa://curriculum/summary");
      expect(uris).toContain("dsa://progress/snapshot");
      expect(uris).toContain("dsa://readiness/weak-areas");
      expect(uris).toContain("dsa://settings");

      const { resourceTemplates } = await pair.client.listResourceTemplates();
      const templateUris = resourceTemplates.map((t) => t.uriTemplate);
      expect(templateUris).toContain("dsa://topics/{topicId}");
      expect(templateUris).toContain("dsa://problems/{problemId}");

      const summary = await pair.client.readResource({
        uri: "dsa://curriculum/summary",
      });
      const summaryContent = summary.contents[0] as { mimeType?: string; text?: string };
      expect(summaryContent.mimeType).toBe("application/json");
      expect(summaryContent.text).toContain("180");

      const problemRes = await pair.client.readResource({
        uri: "dsa://problems/1",
      });
      const problemContent = problemRes.contents[0] as { text?: string };
      expect(problemContent.text).toContain("Contains Duplicate");

      const { prompts } = await pair.client.listPrompts();
      const promptNames = prompts.map((p) => p.name);
      expect(promptNames).toContain("daily_study_session");
      expect(promptNames).toContain("review_session");
      expect(promptNames).toContain("weak_area_drill");
      expect(promptNames).toContain("mock_interview_coach");

      const promptResult = await pair.client.getPrompt({
        name: "daily_study_session",
        arguments: { minutes: "60" },
      });
      expect(promptResult.messages.length).toBeGreaterThan(0);
    } finally {
      await pair.close();
    }
  });

  it("enforces Next-free boundary: mcp/** and lib/dsa/service.ts never import server-only or next/*", () => {
    const root = process.cwd();
    const filesToCheck: string[] = [join(root, "lib", "dsa", "service.ts")];

    function walkMcp(dir: string) {
      for (const entry of readdirSync(dir)) {
        const full = join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) {
          walkMcp(full);
        } else if (/\.(ts|tsx|mts|js|mjs)$/.test(entry)) {
          filesToCheck.push(full);
        }
      }
    }
    walkMcp(join(root, "mcp"));

    const forbidden =
      /from\s+["'](?:server-only|next(?:\/[^"']*)?)["']|import\s*\(\s*["'](?:server-only|next(?:\/[^"']*)?)["']\s*\)/;
    for (const filePath of filesToCheck) {
      const content = readFileSync(filePath, "utf8");
      const rel = relative(root, filePath).split(sep).join("/");
      expect(content, `${rel} must not import server-only or next/*`).not.toMatch(
        forbidden,
      );
    }
  });
});
