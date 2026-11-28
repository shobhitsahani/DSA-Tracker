import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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

vi.mock("server-only", () => ({}));

vi.mock("@e2b/code-interpreter", () => ({
  Sandbox: {
    create: mockCreate,
  },
}));

import { handleRoute, jsonError, jsonOk, readBody } from "@/lib/api";
import { evaluateMockInterviewSession } from "@/lib/dsa/mock-interview";
import {
  executeSandboxCode,
  executeSandboxPython,
  SandboxConfigError,
} from "@/lib/dsa/sandbox";
import { completeDSAMockInterview, createDSAMockInterview } from "@/lib/dsa/server";
import { sandboxExecuteRequestSchema } from "@/types/dsa";

describe("E2B Sandbox Executor, Scoring & Server Derivation", () => {
  const originalEnv = process.env.E2B_API_KEY;
  const originalStorePath = process.env.DSA_STORE_PATH;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.E2B_API_KEY = "test-e2b-key";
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
      const { session } = await createDSAMockInterview(
        {
          durationMinutes: 45,
          problemIds: [13, 14, 15],
        },
        "test-user",
      );

      const completed = await completeDSAMockInterview(
        session.id,
        {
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
        },
        "test-user",
      );

      expect(completed.session.results[0]?.solved).toBe(false);
      expect(completed.session.results[1]?.solved).toBe(false);
      expect(completed.session.results[2]?.solved).toBe(true);
      expect(completed.session.results[0]?.language).toBe("python");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("executes javascript and typescript via sandbox.runCode with language option", async () => {
    const payload = {
      passedAll: true,
      passedCount: 1,
      totalCount: 1,
      testResults: [
        { name: "test_1", passed: true, expected: "3", actual: "3", error: null },
      ],
    };
    mockRunCode.mockResolvedValue({
      logs: {
        stdout: [`__SANDBOX_RESULT__=${JSON.stringify(payload)}\n`],
        stderr: [],
      },
      error: undefined,
    });

    const jsResult = await executeSandboxCode("console.log(3);", "javascript");
    expect(jsResult.passedAll).toBe(true);
    expect(jsResult.passedCount).toBe(1);
    expect(mockRunCode).toHaveBeenCalledWith("console.log(3);", {
      language: "javascript",
      timeoutMs: 5000,
    });

    const tsResult = await executeSandboxCode(
      "const x: number = 3; console.log(x);",
      "typescript",
    );
    expect(tsResult.passedAll).toBe(true);
    expect(mockRunCode).toHaveBeenCalledWith("const x: number = 3; console.log(x);", {
      language: "typescript",
      timeoutMs: 5000,
    });
    expect(mockKill).toHaveBeenCalledTimes(2);
  });

  it("executes java via files.write and commands.run and kills sandbox", async () => {
    const payload = {
      passedAll: true,
      passedCount: 2,
      totalCount: 2,
      testResults: [
        { name: "test_1", passed: true, expected: "1", actual: "1", error: null },
        { name: "test_2", passed: true, expected: "2", actual: "2", error: null },
      ],
    };
    mockCommandsRun.mockResolvedValue({
      exitCode: 0,
      stdout: `java debug\n__SANDBOX_RESULT__=${JSON.stringify(payload)}\n`,
      stderr: "",
    });

    const javaCode = "public class Main { public static void main(String[] a) {} }";
    const result = await executeSandboxCode(javaCode, "java");

    expect(mockFilesWrite).toHaveBeenCalledWith("/tmp/dsa/Main.java", javaCode);
    expect(mockCommandsRun).toHaveBeenCalledWith(
      "javac /tmp/dsa/Main.java && java -cp /tmp/dsa Main",
      { timeoutMs: 5000 },
    );
    expect(mockRunCode).not.toHaveBeenCalled();
    expect(result.passedAll).toBe(true);
    expect(result.passedCount).toBe(2);
    expect(result.stdout).toBe("java debug");
    expect(mockKill).toHaveBeenCalledTimes(1);
  });

  it("executes cpp via files.write and commands.run and captures compile errors", async () => {
    const payload = {
      passedAll: true,
      passedCount: 1,
      totalCount: 1,
      testResults: [
        { name: "test_1", passed: true, expected: "42", actual: "42", error: null },
      ],
    };
    mockCommandsRun.mockResolvedValueOnce({
      exitCode: 0,
      stdout: `__SANDBOX_RESULT__=${JSON.stringify(payload)}\n`,
      stderr: "",
    });

    const cppCode = "#include <iostream>\nint main() { return 0; }";
    const okResult = await executeSandboxCode(cppCode, "cpp");
    expect(mockFilesWrite).toHaveBeenCalledWith("/tmp/dsa/main.cpp", cppCode);
    expect(mockCommandsRun).toHaveBeenCalledWith(
      "g++ -std=c++17 -O2 /tmp/dsa/main.cpp -o /tmp/dsa/main && /tmp/dsa/main",
      { timeoutMs: 5000 },
    );
    expect(okResult.passedAll).toBe(true);

    mockCommandsRun.mockResolvedValueOnce({
      exitCode: 1,
      stdout: "",
      stderr: "/tmp/dsa/main.cpp:2:1: error: expected ';' before '}' token",
    });

    const errResult = await executeSandboxCode("int main() { return 0 }", "cpp");
    expect(errResult.passedAll).toBe(false);
    expect(errResult.passedCount).toBe(0);
    expect(errResult.totalCount).toBe(0);
    expect(errResult.timedOut).toBe(false);
    expect(errResult.stderr).toContain("error: expected ';'");
    expect(mockKill).toHaveBeenCalledTimes(2);
  });

  it("enforces timeout for compiled languages and kills sandbox", async () => {
    mockCommandsRun.mockImplementation(
      () =>
        new Promise(() => {
          // Never resolves to trigger timeoutMs race.
        }),
    );

    const result = await executeSandboxCode("int main() { while(1){} }", "cpp", {
      timeoutMs: 25,
    });
    expect(result.timedOut).toBe(true);
    expect(result.passedAll).toBe(false);
    expect(result.stderr).toContain("timed out");
    expect(mockKill).toHaveBeenCalledTimes(1);
  });

  it("preserves language on MockInterviewResult in completeDSAMockInterview", async () => {
    const dir = mkdtempSync(join(tmpdir(), "dsa-sandbox-lang-"));
    process.env.DSA_STORE_PATH = join(dir, "dsa-store.json");

    try {
      const { session } = await createDSAMockInterview(
        {
          durationMinutes: 30,
          problemIds: [13],
        },
        "test-user",
      );

      const completed = await completeDSAMockInterview(
        session.id,
        {
          results: [
            {
              problemId: 13,
              solved: true,
              timeSpentMinutes: 10,
              usedHint: false,
              codeQualityScore: null,
              communicationScore: null,
              submittedCode: "class Solution {}",
              language: "cpp",
              testsPassed: 4,
              testsTotal: 4,
              runtimeMs: 120,
              timedOut: false,
              sandboxVerified: true,
            },
          ],
        },
        "test-user",
      );

      expect(completed.session.results[0]?.language).toBe("cpp");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
