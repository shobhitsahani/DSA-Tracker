import { z } from "zod";

import { isDatabaseConfigured } from "@/db";
import { getSession } from "@/lib/auth/session";
import { databaseUnavailable, jsonResponse, noStoreHeaders } from "@/lib/mcp/http";
import { checkMcpRateLimit } from "@/lib/mcp/rate-limit";
import {
  DEFAULT_MCP_SCOPES,
  normalizeRequestedScopes,
  parseScopes,
} from "@/lib/mcp/scopes";
import {
  insertMcpToken,
  listUserMcpTokens,
  pruneExpiredMcpRecords,
} from "@/lib/mcp/store";
import { generateMcpToken } from "@/lib/mcp/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createTokenSchema = z.object({
  label: z.string().trim().min(1).max(80),
  scopes: z.array(z.enum(["dsa:read", "dsa:write", "dsa:sandbox"])).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

export async function GET(): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const session = await getSession();
  if (!session) {
    return jsonResponse({ error: "unauthorized" }, { status: 401 });
  }

  const tokens = await listUserMcpTokens(session.userId);
  return jsonResponse(
    {
      tokens: tokens.map((token) => ({
        id: token.id,
        label: token.label,
        clientId: token.clientId,
        scopes: parseScopes(token.scopes),
        expiresAt: token.expiresAt.toISOString(),
        lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
        revokedAt: token.revokedAt?.toISOString() ?? null,
        createdAt: token.createdAt.toISOString(),
      })),
    },
    { headers: noStoreHeaders() },
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const session = await getSession();
  if (!session) {
    return jsonResponse({ error: "unauthorized" }, { status: 401 });
  }

  const rate = checkMcpRateLimit(`create-token:${session.userId}`, 10, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      { status: 429, headers: { "retry-after": String(rate.retryAfterSeconds) } },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = createTokenSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: "invalid_request",
        error_description: "Provide a label (1-80 chars) and valid scopes.",
      },
      { status: 400 },
    );
  }

  const scopes = normalizeRequestedScopes(parsed.data.scopes ?? DEFAULT_MCP_SCOPES);
  const expiresInDays = parsed.data.expiresInDays ?? 90;
  const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  const { raw, hash } = generateMcpToken("dsa_pat");

  await insertMcpToken({
    id: hash,
    userId: session.userId,
    clientId: null,
    label: parsed.data.label,
    kind: "access",
    scopes,
    expiresAt,
  });

  void pruneExpiredMcpRecords();

  return jsonResponse(
    {
      token: raw,
      tokenType: "Bearer",
      scopes,
      expiresAt: expiresAt.toISOString(),
    },
    { status: 201, headers: noStoreHeaders() },
  );
}
