import { handleRoute, jsonOk, readBody } from "@/lib/api";
import { executeSandboxPython } from "@/lib/dsa/sandbox";
import { buildSandboxRunnerScript } from "@/lib/dsa/sandbox-tests";
import { sandboxExecuteRequestSchema } from "@/types/dsa";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = await readBody(request, sandboxExecuteRequestSchema);
    const script = buildSandboxRunnerScript(body.problemId, body.code, body.mode);
    const result = await executeSandboxPython(script);
    return jsonOk(result);
  });
}
