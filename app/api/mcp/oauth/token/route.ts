import { isDatabaseConfigured } from "@/db";
import { databaseUnavailable, jsonResponse, noStoreHeaders } from "@/lib/mcp/http";
import { verifyPkceChallenge } from "@/lib/mcp/oauth";
import { checkMcpRateLimit } from "@/lib/mcp/rate-limit";
import { parseScopes, serializeScopes } from "@/lib/mcp/scopes";
import {
  consumeMcpAuthorizationCode,
  findMcpAuthorizationCode,
  findMcpClient,
  findMcpToken,
  insertMcpToken,
  revokeMcpTokenById,
  revokeMcpTokenFamily,
} from "@/lib/mcp/store";
import { generateMcpToken, hashMcpToken } from "@/lib/mcp/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function field(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function oauthError(error: string, description: string, status = 400): Response {
  return jsonResponse(
    { error, error_description: description },
    { status, headers: noStoreHeaders() },
  );
}

export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const rate = checkMcpRateLimit(`oauth-token:${clientIp(request)}`, 20, 60_000);
  if (!rate.allowed) {
    return jsonResponse(
      { error: "slow_down", error_description: "Too many token requests." },
      {
        status: 429,
        headers: {
          ...noStoreHeaders(),
          "retry-after": String(rate.retryAfterSeconds),
        },
      },
    );
  }

  const form = await request.formData().catch(() => null);
  if (!form) return oauthError("invalid_request", "Expected form-encoded body.");

  const grantType = field(form, "grant_type");
  if (grantType === "authorization_code") {
    return exchangeAuthorizationCode(form);
  }
  if (grantType === "refresh_token") {
    return exchangeRefreshToken(form);
  }
  return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
}

async function exchangeAuthorizationCode(form: FormData): Promise<Response> {
  const code = field(form, "code");
  const redirectUri = field(form, "redirect_uri");
  const clientId = field(form, "client_id");
  const verifier = field(form, "code_verifier");

  if (!code || !redirectUri || !clientId || !verifier) {
    return oauthError(
      "invalid_request",
      "code, redirect_uri, client_id and code_verifier are required.",
    );
  }

  const codeHash = hashMcpToken(code);
  const record = await findMcpAuthorizationCode(codeHash);
  if (!record) return oauthError("invalid_grant", "Unknown authorization code.");
  if (record.usedAt)
    return oauthError("invalid_grant", "Authorization code already used.");
  if (record.expiresAt.getTime() <= Date.now()) {
    return oauthError("invalid_grant", "Authorization code expired.");
  }
  if (record.clientId !== clientId) {
    return oauthError(
      "invalid_grant",
      "Authorization code was issued to another client.",
    );
  }
  if (record.redirectUri !== redirectUri) {
    return oauthError(
      "invalid_grant",
      "redirect_uri does not match the authorization request.",
    );
  }
  if (!verifyPkceChallenge(verifier, record.codeChallenge)) {
    return oauthError("invalid_grant", "PKCE verification failed.");
  }

  const consumed = await consumeMcpAuthorizationCode(codeHash);
  if (!consumed) return oauthError("invalid_grant", "Authorization code already used.");

  const client = await findMcpClient(consumed.clientId);
  if (!client) return oauthError("invalid_client", "Unknown client.");

  const scopes = parseScopes(consumed.scopes);
  const access = generateMcpToken("dsa_at");
  const refresh = generateMcpToken("dsa_rt");
  const now = Date.now();

  await insertMcpToken({
    id: access.hash,
    userId: consumed.userId,
    clientId: consumed.clientId,
    label: null,
    kind: "access",
    scopes,
    expiresAt: new Date(now + ACCESS_TOKEN_TTL_MS),
  });
  await insertMcpToken({
    id: refresh.hash,
    userId: consumed.userId,
    clientId: consumed.clientId,
    label: null,
    kind: "refresh",
    scopes,
    expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
  });

  return jsonResponse(
    {
      access_token: access.raw,
      token_type: "Bearer",
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      refresh_token: refresh.raw,
      scope: serializeScopes(scopes),
    },
    { headers: noStoreHeaders() },
  );
}

async function exchangeRefreshToken(form: FormData): Promise<Response> {
  const raw = field(form, "refresh_token");
  const clientId = field(form, "client_id");
  if (!raw) return oauthError("invalid_request", "refresh_token is required.");

  const row = await findMcpToken(hashMcpToken(raw));
  if (!row || row.kind !== "refresh") {
    return oauthError("invalid_grant", "Unknown refresh token.");
  }
  if (clientId && row.clientId && clientId !== row.clientId) {
    return oauthError("invalid_grant", "Refresh token was issued to another client.");
  }

  // Reuse of a rotated token means the token leaked: revoke the whole family.
  if (row.revokedAt) {
    await revokeMcpTokenFamily(row.userId, row.clientId);
    return oauthError("invalid_grant", "Refresh token reuse detected; tokens revoked.");
  }
  if (row.expiresAt.getTime() <= Date.now()) {
    return oauthError("invalid_grant", "Refresh token expired.");
  }

  const scopes = parseScopes(row.scopes);
  const access = generateMcpToken("dsa_at");
  const refresh = generateMcpToken("dsa_rt");
  const now = Date.now();

  await revokeMcpTokenById(row.id);
  await insertMcpToken({
    id: access.hash,
    userId: row.userId,
    clientId: row.clientId,
    label: null,
    kind: "access",
    scopes,
    expiresAt: new Date(now + ACCESS_TOKEN_TTL_MS),
  });
  await insertMcpToken({
    id: refresh.hash,
    userId: row.userId,
    clientId: row.clientId,
    label: null,
    kind: "refresh",
    scopes,
    expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
    rotatedFrom: row.id,
  });

  return jsonResponse(
    {
      access_token: access.raw,
      token_type: "Bearer",
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      refresh_token: refresh.raw,
      scope: serializeScopes(scopes),
    },
    { headers: noStoreHeaders() },
  );
}
