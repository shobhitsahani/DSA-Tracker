import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";

import { getDb } from "@/db";
import { mcpAuditLog, mcpAuthorizationCodes, mcpClients, mcpTokens } from "@/db/schema";
import type { McpScope } from "./scopes";
import { serializeScopes } from "./scopes";

function requireDb() {
  const db = getDb();
  if (!db) throw new Error("DATABASE_URL is not configured.");
  return db;
}

export async function findMcpToken(tokenHash: string) {
  const db = requireDb();
  const rows = await db
    .select()
    .from(mcpTokens)
    .where(eq(mcpTokens.id, tokenHash))
    .limit(1);
  return rows[0] ?? null;
}

export async function insertMcpToken(input: {
  id: string;
  userId: string;
  clientId: string | null;
  label: string | null;
  kind: "access" | "refresh";
  scopes: readonly McpScope[];
  expiresAt: Date;
  rotatedFrom?: string | null;
}) {
  const db = requireDb();
  await db.insert(mcpTokens).values({
    id: input.id,
    userId: input.userId,
    clientId: input.clientId,
    label: input.label,
    kind: input.kind,
    scopes: serializeScopes(input.scopes),
    expiresAt: input.expiresAt,
    rotatedFrom: input.rotatedFrom ?? null,
  });
}

export async function touchMcpToken(tokenHash: string): Promise<void> {
  const db = requireDb();
  const cutoff = new Date(Date.now() - 60_000);
  await db
    .update(mcpTokens)
    .set({ lastUsedAt: new Date() })
    .where(
      and(
        eq(mcpTokens.id, tokenHash),
        or(isNull(mcpTokens.lastUsedAt), lt(mcpTokens.lastUsedAt, cutoff)),
      ),
    );
}

export async function listUserMcpTokens(userId: string) {
  const db = requireDb();
  return db
    .select({
      id: mcpTokens.id,
      label: mcpTokens.label,
      clientId: mcpTokens.clientId,
      kind: mcpTokens.kind,
      scopes: mcpTokens.scopes,
      expiresAt: mcpTokens.expiresAt,
      lastUsedAt: mcpTokens.lastUsedAt,
      revokedAt: mcpTokens.revokedAt,
      createdAt: mcpTokens.createdAt,
    })
    .from(mcpTokens)
    .where(and(eq(mcpTokens.userId, userId), eq(mcpTokens.kind, "access")))
    .orderBy(desc(mcpTokens.createdAt));
}

/** Revokes a single token by hash without an ownership check. Internal only. */
export async function revokeMcpTokenById(tokenHash: string): Promise<void> {
  const db = requireDb();
  await db
    .update(mcpTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(mcpTokens.id, tokenHash), isNull(mcpTokens.revokedAt)));
}

export async function revokeUserMcpToken(
  userId: string,
  tokenHash: string,
): Promise<boolean> {
  const db = requireDb();
  const rows = await db
    .update(mcpTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(mcpTokens.id, tokenHash),
        eq(mcpTokens.userId, userId),
        isNull(mcpTokens.revokedAt),
      ),
    )
    .returning({ id: mcpTokens.id });
  return rows.length > 0;
}

/** Revokes every token in a user/client family after refresh-token reuse. */
export async function revokeMcpTokenFamily(
  userId: string,
  clientId: string | null,
): Promise<void> {
  const db = requireDb();
  await db
    .update(mcpTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(mcpTokens.userId, userId),
        isNull(mcpTokens.revokedAt),
        clientId ? eq(mcpTokens.clientId, clientId) : isNull(mcpTokens.clientId),
      ),
    );
}

export async function insertMcpClient(input: {
  id: string;
  name: string;
  redirectUris: string[];
}) {
  const db = requireDb();
  await db.insert(mcpClients).values(input);
}

export async function findMcpClient(clientId: string) {
  const db = requireDb();
  const rows = await db
    .select()
    .from(mcpClients)
    .where(eq(mcpClients.id, clientId))
    .limit(1);
  return rows[0] ?? null;
}

export async function insertMcpAuthorizationCode(input: {
  id: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: readonly McpScope[];
  resource: string | null;
  expiresAt: Date;
}) {
  const db = requireDb();
  await db.insert(mcpAuthorizationCodes).values({
    id: input.id,
    clientId: input.clientId,
    userId: input.userId,
    redirectUri: input.redirectUri,
    codeChallenge: input.codeChallenge,
    scopes: serializeScopes(input.scopes),
    resource: input.resource,
    expiresAt: input.expiresAt,
  });
}

export async function findMcpAuthorizationCode(codeHash: string) {
  const db = requireDb();
  const rows = await db
    .select()
    .from(mcpAuthorizationCodes)
    .where(eq(mcpAuthorizationCodes.id, codeHash))
    .limit(1);
  return rows[0] ?? null;
}

/** Atomically claims an authorization code so it can only be exchanged once. */
export async function consumeMcpAuthorizationCode(codeHash: string) {
  const db = requireDb();
  const now = new Date();
  const rows = await db
    .update(mcpAuthorizationCodes)
    .set({ usedAt: now })
    .where(
      and(
        eq(mcpAuthorizationCodes.id, codeHash),
        isNull(mcpAuthorizationCodes.usedAt),
        gt(mcpAuthorizationCodes.expiresAt, now),
      ),
    )
    .returning();
  return rows[0] ?? null;
}

export async function recordMcpAudit(input: {
  userId: string;
  clientId: string | null;
  tool: string;
  ok: boolean;
  durationMs: number;
}): Promise<void> {
  try {
    const db = requireDb();
    await db.insert(mcpAuditLog).values(input);
  } catch {
    // Auditing must never break a tool call.
  }
}

/** Removes expired codes and long-dead tokens. Best-effort. */
export async function pruneExpiredMcpRecords(): Promise<void> {
  try {
    const db = requireDb();
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    await db
      .delete(mcpAuthorizationCodes)
      .where(lt(mcpAuthorizationCodes.expiresAt, cutoff));
    await db.delete(mcpTokens).where(lt(mcpTokens.expiresAt, cutoff));
  } catch {
    // Cleanup is opportunistic.
  }
}
