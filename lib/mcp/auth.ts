import { isDatabaseConfigured } from "@/db";
import { findMcpToken, touchMcpToken } from "./store";
import type { McpScope } from "./scopes";
import { parseScopes } from "./scopes";
import { extractBearerToken, hashMcpToken } from "./tokens";

export type McpAuthFailureReason =
  "missing" | "invalid" | "expired" | "revoked" | "database";

export type McpAuthResult =
  | {
      ok: true;
      userId: string;
      scopes: McpScope[];
      clientId: string | null;
      tokenId: string;
    }
  | { ok: false; reason: McpAuthFailureReason };

/**
 * Resolves the owner behind a hosted MCP request.
 *
 * MCP clients have no cookies, so the bearer token is the only identity
 * carrier. Only the SHA-256 hash is looked up; raw tokens never touch storage.
 */
export async function authenticateMcpRequest(request: Request): Promise<McpAuthResult> {
  if (!isDatabaseConfigured()) return { ok: false, reason: "database" };

  const raw = extractBearerToken(request);
  if (!raw) return { ok: false, reason: "missing" };

  let row;
  try {
    row = await findMcpToken(hashMcpToken(raw));
  } catch {
    return { ok: false, reason: "database" };
  }

  if (!row) return { ok: false, reason: "invalid" };
  if (row.kind !== "access") return { ok: false, reason: "invalid" };
  if (row.revokedAt) return { ok: false, reason: "revoked" };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" };

  void touchMcpToken(row.id).catch(() => undefined);

  return {
    ok: true,
    userId: row.userId,
    scopes: parseScopes(row.scopes),
    clientId: row.clientId,
    tokenId: row.id,
  };
}
