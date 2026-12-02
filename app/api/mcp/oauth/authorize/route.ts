import crypto from "node:crypto";
import { z } from "zod";

import { isDatabaseConfigured } from "@/db";
import { getSession } from "@/lib/auth/session";
import { databaseUnavailable, jsonResponse, resolveOrigin } from "@/lib/mcp/http";
import { buildRedirectUrl, isValidCodeChallenge } from "@/lib/mcp/oauth";
import { normalizeRequestedScopes } from "@/lib/mcp/scopes";
import { findMcpClient, insertMcpAuthorizationCode } from "@/lib/mcp/store";
import { hashMcpToken } from "@/lib/mcp/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTHORIZATION_CODE_TTL_MS = 60_000;

const consentSchema = z.object({
  clientId: z.string().min(1).max(200),
  redirectUri: z.string().min(1).max(2000),
  codeChallenge: z.string().min(43).max(128),
  scopes: z.array(z.string().max(40)).max(10).optional(),
  state: z.string().max(2000).nullable().optional(),
  resource: z.string().max(2000).nullable().optional(),
  decision: z.enum(["allow", "deny"]),
});

export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const origin = request.headers.get("origin");
  const allowedOrigins = new Set([new URL(request.url).origin, resolveOrigin(request)]);
  if (!origin || !allowedOrigins.has(origin)) {
    return jsonResponse(
      { error: "invalid_request", error_description: "Origin mismatch." },
      { status: 403 },
    );
  }

  const session = await getSession();
  if (!session) {
    return jsonResponse({ error: "unauthorized" }, { status: 401 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { error: "invalid_request", error_description: "Invalid consent payload." },
      { status: 400 },
    );
  }

  const { clientId, redirectUri, codeChallenge, decision } = parsed.data;
  const state = parsed.data.state ?? undefined;

  const client = await findMcpClient(clientId);
  if (!client) {
    return jsonResponse({ error: "invalid_client" }, { status: 400 });
  }

  // Never redirect to an unregistered URI, even on denial.
  if (!client.redirectUris.includes(redirectUri)) {
    return jsonResponse(
      { error: "invalid_request", error_description: "redirect_uri is not registered." },
      { status: 400 },
    );
  }

  if (!isValidCodeChallenge(codeChallenge)) {
    return jsonResponse(
      { error: "invalid_request", error_description: "Invalid PKCE challenge." },
      { status: 400 },
    );
  }

  if (decision === "deny") {
    return jsonResponse({
      redirectTo: buildRedirectUrl(redirectUri, { error: "access_denied", state }),
    });
  }

  const scopes = normalizeRequestedScopes(parsed.data.scopes);
  const code = crypto.randomBytes(32).toString("base64url");

  await insertMcpAuthorizationCode({
    id: hashMcpToken(code),
    clientId,
    userId: session.userId,
    redirectUri,
    codeChallenge,
    scopes,
    resource: parsed.data.resource ?? null,
    expiresAt: new Date(Date.now() + AUTHORIZATION_CODE_TTL_MS),
  });

  return jsonResponse({
    redirectTo: buildRedirectUrl(redirectUri, { code, state }),
  });
}
