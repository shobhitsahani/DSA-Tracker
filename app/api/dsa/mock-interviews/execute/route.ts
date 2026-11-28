import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { requireOwnerId } from "@/lib/auth/session";
import { executeSandboxCode } from "@/lib/dsa/sandbox";
import { buildSandboxRunnerScript } from "@/lib/dsa/sandbox-tests";
import { sandboxExecuteRequestSchema } from "@/types/dsa";

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireOwnerId();
    const body = await readBody(request, sandboxExecuteRequestSchema);
    const script = buildSandboxRunnerScript(
      body.problemId,
      body.code,
      body.mode,
      body.language,
    );
    const result = await executeSandboxCode(script, body.language);
    return jsonOk(result);
  });
}
