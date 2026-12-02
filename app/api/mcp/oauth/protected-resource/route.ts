import { jsonResponse, resolveOrigin } from "@/lib/mcp/http";
import { MCP_SCOPES } from "@/lib/mcp/scopes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** RFC 9728 protected resource metadata for the hosted MCP endpoint. */
export async function GET(request: Request): Promise<Response> {
  const origin = resolveOrigin(request);
  return jsonResponse({
    resource: `${origin}/api/mcp`,
    authorization_servers: [origin],
    scopes_supported: [...MCP_SCOPES],
    bearer_methods_supported: ["header"],
  });
}
