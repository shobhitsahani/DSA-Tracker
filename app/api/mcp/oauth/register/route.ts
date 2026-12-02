import crypto from "node:crypto";
import { z } from "zod";

import { isDatabaseConfigured } from "@/db";
import { databaseUnavailable, jsonResponse } from "@/lib/mcp/http";
import { isValidRedirectUri } from "@/lib/mcp/oauth";
import { checkMcpRateLimit } from "@/lib/mcp/rate-limit";
import { insertMcpClient } from "@/lib/mcp/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const registerSchema = z.object({
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().max(2000)).min(1).max(10),
  grant_types: z.array(z.string().max(40)).optional(),
  response_types: z.array(z.string().max(40)).optional(),
  token_endpoint_auth_method: z.string().max(40).optional(),
});

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** RFC 7591 dynamic client registration for public PKCE clients. */
export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const rate = checkMcpRateLimit(`oauth-register:${clientIp(request)}`, 20, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "slow_down", error_description: "Too many registration attempts." },
      { status: 429, headers: { "retry-after": String(rate.retryAfterSeconds) } },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: "invalid_client_metadata",
        error_description: "redirect_uris must contain 1-10 absolute URLs.",
      },
      { status: 400 },
    );
  }

  const authMethod = parsed.data.token_endpoint_auth_method ?? "none";
  if (authMethod !== "none") {
    return jsonResponse(
      {
        error: "invalid_client_metadata",
        error_description:
          "Only public clients using token_endpoint_auth_method=none are supported.",
      },
      { status: 400 },
    );
  }

  const redirectUris = parsed.data.redirect_uris;
  if (!redirectUris.every(isValidRedirectUri)) {
    return jsonResponse(
      {
        error: "invalid_redirect_uri",
        error_description:
          "Redirect URIs must be absolute, fragment-free, and HTTPS unless they target localhost.",
      },
      { status: 400 },
    );
  }

  const clientId = `mcpc_${crypto.randomBytes(16).toString("base64url")}`;
  const clientName = parsed.data.client_name ?? "MCP client";

  await insertMcpClient({ id: clientId, name: clientName, redirectUris });

  return jsonResponse(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    { status: 201 },
  );
}
