import "server-only";

import { Sandbox } from "@e2b/code-interpreter";

import { RoadmapError } from "@/lib/errors";
import {
  sandboxExecuteResponseSchema,
  sandboxTestCaseResultSchema,
  type SandboxExecuteResponse,
} from "@/types/dsa";

export const SANDBOX_TIMEOUT_MS = 5000;
export const SANDBOX_RESULT_PREFIX = "__SANDBOX_RESULT__=";

export class SandboxConfigError extends RoadmapError {
  constructor(message = "E2B_API_KEY is not configured on the server.") {
    super(message, 503, "SANDBOX_NOT_CONFIGURED");
    this.name = "SandboxConfigError";
  }
}

class SandboxTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Execution timed out after ${timeoutMs}ms.`);
    this.name = "SandboxTimeoutError";
  }
}

function getE2BApiKey(): string {
  const apiKey = process.env.E2B_API_KEY?.trim();
  if (!apiKey) {
    throw new SandboxConfigError();
  }
  return apiKey;
}

function isTimeoutError(error: unknown): boolean {
  if (error instanceof SandboxTimeoutError) return true;
  if (!error || typeof error !== "object") return false;
  const record = error as { name?: unknown; message?: unknown };
  if (record.name === "TimeoutError" || record.name === "SandboxTimeoutError") {
    return true;
  }
  return typeof record.message === "string" && /timed?\s*out/i.test(record.message);
}

function parseSandboxStdout(rawStdout: string): {
  cleanStdout: string;
  parsedPayload: {
    passedAll: boolean;
    passedCount: number;
    totalCount: number;
    testResults: ReturnType<typeof sandboxTestCaseResultSchema.parse>[];
  } | null;
} {
  const lines = rawStdout.split(/\r?\n/);
  const visibleLines: string[] = [];
  let resultLine: string | null = null;

  for (const line of lines) {
    if (line.startsWith(SANDBOX_RESULT_PREFIX)) {
      resultLine = line.slice(SANDBOX_RESULT_PREFIX.length);
    } else {
      visibleLines.push(line);
    }
  }

  const cleanStdout = visibleLines.join("\n").trim();
  if (!resultLine) {
    return { cleanStdout, parsedPayload: null };
  }

  try {
    const rawJson = JSON.parse(resultLine) as {
      passedAll?: unknown;
      passedCount?: unknown;
      totalCount?: unknown;
      testResults?: unknown;
    };
    const testResults = sandboxTestCaseResultSchema
      .array()
      .parse(rawJson.testResults ?? []);
    const totalCount =
      typeof rawJson.totalCount === "number" && Number.isInteger(rawJson.totalCount)
        ? Math.max(0, rawJson.totalCount)
        : testResults.length;
    const passedCount =
      typeof rawJson.passedCount === "number" && Number.isInteger(rawJson.passedCount)
        ? Math.max(0, Math.min(totalCount, rawJson.passedCount))
        : testResults.filter((t) => t.passed).length;
    const passedAll =
      typeof rawJson.passedAll === "boolean"
        ? rawJson.passedAll && totalCount > 0 && passedCount === totalCount
        : totalCount > 0 && passedCount === totalCount;

    return {
      cleanStdout,
      parsedPayload: {
        passedAll,
        passedCount,
        totalCount,
        testResults,
      },
    };
  } catch {
    return { cleanStdout, parsedPayload: null };
  }
}

/** Executes a self-contained Python test-runner script in an E2B sandbox with a 5000ms timeout. */
export async function executeSandboxPython(
  script: string,
  opts?: { timeoutMs?: number },
): Promise<SandboxExecuteResponse> {
  const apiKey = getE2BApiKey();
  const timeoutMs = opts?.timeoutMs ?? SANDBOX_TIMEOUT_MS;
  const startedAt = Date.now();
  let sandbox: Sandbox | null = null;
  let timerId: ReturnType<typeof setTimeout> | undefined;

  try {
    sandbox = await Sandbox.create({ apiKey });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timerId = setTimeout(() => {
        reject(new SandboxTimeoutError(timeoutMs));
      }, timeoutMs);
    });

    const execution = await Promise.race([
      sandbox.runCode(script, { timeoutMs }),
      timeoutPromise,
    ]);

    const runtimeMs = Math.max(0, Date.now() - startedAt);
    const rawStdout = (execution.logs?.stdout ?? []).join("");
    let stderr = (execution.logs?.stderr ?? []).join("").trim();

    if (execution.error) {
      if (execution.error.name === "TimeoutError") {
        return sandboxExecuteResponseSchema.parse({
          passedAll: false,
          passedCount: 0,
          totalCount: 0,
          runtimeMs,
          timedOut: true,
          stdout: "",
          stderr: stderr || `Execution timed out after ${timeoutMs}ms.`,
          testResults: [],
        });
      }
      const errText = [
        `${execution.error.name}: ${execution.error.value}`.trim(),
        execution.error.traceback?.trim() ?? "",
      ]
        .filter(Boolean)
        .join("\n");
      if (errText && !stderr.includes(errText)) {
        stderr = stderr ? `${stderr}\n${errText}` : errText;
      }
    }

    const { cleanStdout, parsedPayload } = parseSandboxStdout(rawStdout);

    if (!parsedPayload) {
      return sandboxExecuteResponseSchema.parse({
        passedAll: false,
        passedCount: 0,
        totalCount: 0,
        runtimeMs,
        timedOut: false,
        stdout: cleanStdout,
        stderr,
        testResults: [],
      });
    }

    return sandboxExecuteResponseSchema.parse({
      passedAll: parsedPayload.passedAll,
      passedCount: parsedPayload.passedCount,
      totalCount: parsedPayload.totalCount,
      runtimeMs,
      timedOut: false,
      stdout: cleanStdout,
      stderr,
      testResults: parsedPayload.testResults,
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      return sandboxExecuteResponseSchema.parse({
        passedAll: false,
        passedCount: 0,
        totalCount: 0,
        runtimeMs: Math.max(0, Date.now() - startedAt),
        timedOut: true,
        stdout: "",
        stderr: `Execution timed out after ${timeoutMs}ms.`,
        testResults: [],
      });
    }
    throw error;
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
    if (sandbox) {
      await sandbox.kill().catch(() => undefined);
    }
  }
}
