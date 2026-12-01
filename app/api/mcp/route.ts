import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { isDatabaseConfigured } from "@/db";
import { createDSAMcpServer } from "@/mcp/dsa-server";
import { authenticateMcpRequest } from "@/lib/mcp/auth";
import {
  databaseUnavailable,
  jsonResponse,
  mcpUnauthorized,
  methodNotAllowed,
} from "@/lib/mcp/http";
import { checkMcpRateLimit } from "@/lib/mcp/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers":
    "authorization, content-type, mcp-protocol-version, mcp-session-id",
  "access-control-expose-headers": "mcp-session-id",
};

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const auth = await authenticateMcpRequest(request);
  if (!auth.ok) {
    if (auth.reason === "database") return databaseUnavailable();
    return withCors(mcpUnauthorized(request));
  }

  const rate = checkMcpRateLimit(`mcp-token:${auth.tokenId}`, 120, 60_000);
  if (!rate.allowed) {
    return withCors(
      jsonResponse(
        {
          jsonrpc: "2.0",
          error: { code: -32000, message: "Rate limit exceeded" },
          id: null,
        },
        {
          status: 429,
          headers: { "retry-after": String(rate.retryAfterSeconds) },
        },
      ),
    );
  }

  const { server } = createDSAMcpServer({
    ownerId: auth.userId,
    hosted: true,
    scopes: auth.scopes,
    clientId: auth.clientId,
  });

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  try {
    const response = await transport.handleRequest(request);
    return withCors(response);
  } finally {
    // JSON responses are fully buffered, so closing here cannot truncate them.
    await server.close().catch(() => undefined);
  }
}

export async function GET(): Promise<Response> {
  return methodNotAllowed("POST, OPTIONS");
}

export async function DELETE(): Promise<Response> {
  return methodNotAllowed("POST, OPTIONS");
}
