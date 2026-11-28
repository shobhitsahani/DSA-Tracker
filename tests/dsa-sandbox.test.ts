import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreate, mockRunCode, mockKill } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
  mockRunCode: vi.fn(),
  mockKill: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@e2b/code-interpreter", () => ({
  Sandbox: {
    create: mockCreate,
  },
}));

import { handleRoute, jsonError, jsonOk, readBody } from "@/lib/api";
import { evaluateMockInterviewSession } from "@/lib/dsa/mock-interview";
import { executeSandboxPython, SandboxConfigError } from "@/lib/dsa/sandbox";
import { completeDSAMockInterview, createDSAMockInterview } from "@/lib/dsa/server";
import { sandboxExecuteRequestSchema } from "@/types/dsa";

describe("E2B Sandbox Executor, Scoring & Server Derivation", () => {
  const originalEnv = process.env.E2B_API_KEY;
  const originalStorePath = process.env.DSA_STORE_PATH;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.E2B_API_KEY = "test-e2b-key";
    mockKill.mockResolvedValue(true);
    mockCreate.mockResolvedValue({
      runCode: mockRunCode,
      kill: mockKill,
    });
  });

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.E2B_API_KEY;
    } else {
      process.env.E2B_API_KEY = originalEnv;
    }
    if (originalStorePath === undefined) {
      delete process.env.DSA_STORE_PATH;
    } else {
      process.env.DSA_STORE_PATH = originalStorePath;
    }
  });

  it("returns verified pass result and disposes sandbox", async () => {
    const payload = {
      passedAll: true,
      passedCount: 2,
      totalCount: 2,
      testResults: [
        {
          name: "test_1",
          passed: true,
          expected: "[0, 1]",
          actual: "[0, 1]",
          error: null,
        },
        {
          name: "test_2",
          passed: true,
          expected: "[1, 2]",
          actual: "[1, 2]",
          error: null,
        },
      ],
    };
    mockRunCode.mockResolvedValue({
      logs: {
        stdout: ["debug print\n", `__SANDBOX_RESULT__=${JSON.stringify(payload)}\n`],
        stderr: [],
      },
      error: undefined,
    });

    const result = await executeSandboxPython("print('hi')");
    expect(result.passedAll).toBe(true);
    expect(result.passedCount).toBe(2);
    expect(result.totalCount).toBe(2);
    expect(result.timedOut).toBe(false);
    expect(result.stdout).toBe("debug print");
    expect(result.stderr).toBe("");
    expect(result.testResults).toHaveLength(2);
    expect(mockKill).toHaveBeenCalledTimes(1);
  });

  it("handles partial pass results accurately", async () => {
    const payload = {
      passedAll: false,
      passedCount: 1,
      totalCount: 3,
      testResults: [
        { name: "test_1", passed: true, expected: "True", actual: "True", error: null },
        { name: "test_2", passed: false, expected: "False", actual: "True", error: null },
        {
          name: "test_3",
          passed: false,
          expected: "True",
          actual: "None",
          error: "ValueError",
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

    const result = await executeSandboxPython("def solve(): pass");
    expect(result.passedAll).toBe(false);
    expect(result.passedCount).toBe(1);
    expect(result.totalCount).toBe(3);
    expect(result.timedOut).toBe(false);
    expect(mockKill).toHaveBeenCalledTimes(1);
  });

  it("captures Python syntax errors and still kills sandbox", async () => {
    mockRunCode.mockResolvedValue({
      logs: { stdout: [], stderr: [] },
      error: {
        name: "SyntaxError",
        value: "invalid syntax (<string>, line 1)",
        traceback: '  File "<string>", line 1\n    def broken(:\n              ^',
      },
    });

    const result = await executeSandboxPython("def broken(:");
    expect(result.passedAll).toBe(false);
    expect(result.passedCount).toBe(0);
    expect(result.totalCount).toBe(0);
    expect(result.timedOut).toBe(false);
    expect(result.stderr).toContain("SyntaxError");
    expect(mockKill).toHaveBeenCalledTimes(1);
  });

  it("enforces timeout, marks timedOut=true, and kills sandbox", async () => {
    mockRunCode.mockImplementation(
      () =>
        new Promise(() => {
          // Never resolves to trigger timeoutMs race.
        }),
    );

    const result = await executeSandboxPython("while True: pass", { timeoutMs: 25 });
    expect(result.timedOut).toBe(true);
    expect(result.passedAll).toBe(false);
    expect(result.passedCount).toBe(0);
    expect(result.totalCount).toBe(0);
    expect(result.stderr).toContain("timed out");
    expect(mockKill).toHaveBeenCalledTimes(1);
  });

  it("throws 503 SandboxConfigError and maps to HTTP 503 when E2B_API_KEY is missing", async () => {
    delete process.env.E2B_API_KEY;

    await expect(executeSandboxPython("print(1)")).rejects.toBeInstanceOf(
      SandboxConfigError,
    );

    const res = await handleRoute(async () => {
      const result = await executeSandboxPython("print(1)");
      return jsonOk(result);
    });
    expect(res.status).toBe(503);
    const json = (await res.json()) as { error: { code: string } };
    expect(json.error.code).toBe("SANDBOX_NOT_CONFIGURED");
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns 400 on invalid sandboxExecuteRequestSchema input via readBody/jsonError", async () => {
    const badReq = new Request("http://localhost/api/dsa/mock-interviews/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: "", problemId: 999, code: "", mode: "run" }),
    });

    const res = await handleRoute(async () => {
      const body = await readBody(badReq, sandboxExecuteRequestSchema);
      return jsonOk(body);
    });
    expect(res.status).toBe(400);

    const errRes = jsonError(new SandboxConfigError());
    expect(errRes.status).toBe(503);
  });

  it("scores verified test pass rate, hints, and time efficiency while staying legacy-compatible", () => {
    const verifiedEval = evaluateMockInterviewSession({
      durationMinutes: 30,
      problemIds: [13, 14],
      results: [
        {
          problemId: 13,
          solved: true,
          timeSpentMinutes: 15,
          usedHint: false,
          codeQualityScore: 3,
          communicationScore: 3,
          submittedCode: "def a(): pass",
          testsPassed: 4,
          testsTotal: 4,
          runtimeMs: 42,
          timedOut: false,
          sandboxVerified: true,
        },
        {
          problemId: 14,
          solved: false,
          timeSpentMinutes: 15,
          usedHint: true,
          codeQualityScore: 3,
          communicationScore: 3,
          submittedCode: "def b(): pass",
          testsPassed: 2,
          testsTotal: 4,
          runtimeMs: 50,
          timedOut: false,
          sandboxVerified: true,
        },
      ],
    });
    // Problem 13: 1.0, Problem 14: 0.5 * 0.75 = 0.375 -> (1.375 / 2) * 100 = 68.75
    expect(verifiedEval.solvedCount).toBe(1);
    expect(verifiedEval.overallScore).toBe(68.75);
    expect(verifiedEval.passed).toBe(false);

    const legacyEval = evaluateMockInterviewSession({
      durationMinutes: 30,
      problemIds: [13],
      results: [
        {
          problemId: 13,
          solved: true,
          timeSpentMinutes: 20,
          usedHint: false,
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
    expect(legacyEval.solvedCount).toBe(1);
    expect(legacyEval.passed).toBe(true);
  });

  it("derives solved on server from sandboxVerified and test counts, ignoring spoofed solved=true", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dsa-sandbox-server-"));
    process.env.DSA_STORE_PATH = join(dir, "dsa-store.json");

    try {
      const { session } = await createDSAMockInterview({
        durationMinutes: 45,
        problemIds: [13, 14, 15],
      });

      const completed = await completeDSAMockInterview(session.id, {
        results: [
          {
            problemId: 13,
            solved: true,
            timeSpentMinutes: 10,
            usedHint: false,
            codeQualityScore: 5,
            communicationScore: 5,
            submittedCode: "",
            testsPassed: 0,
            testsTotal: 0,
            runtimeMs: null,
            timedOut: false,
            sandboxVerified: false,
          },
          {
            problemId: 14,
            solved: true,
            timeSpentMinutes: 10,
            usedHint: false,
            codeQualityScore: null,
            communicationScore: null,
            submittedCode: "def f(): pass",
            testsPassed: 2,
            testsTotal: 3,
            runtimeMs: 30,
            timedOut: false,
            sandboxVerified: true,
          },
          {
            problemId: 15,
            solved: false,
            timeSpentMinutes: 12,
            usedHint: false,
            codeQualityScore: null,
            communicationScore: null,
            submittedCode: "def g(): pass",
            testsPassed: 5,
            testsTotal: 5,
            runtimeMs: 25,
            timedOut: false,
            sandboxVerified: true,
          },
        ],
      });

      expect(completed.session.results[0]?.solved).toBe(false);
      expect(completed.session.results[1]?.solved).toBe(false);
      expect(completed.session.results[2]?.solved).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
