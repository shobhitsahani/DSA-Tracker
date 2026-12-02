import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as dsaServiceModule from "@/lib/dsa/service";
import { createEmptyDSASnapshot } from "@/lib/dsa/local-store";
import { parseScopes, serializeScopes, type McpScope } from "@/lib/mcp/scopes";
import { resetMcpRateLimits } from "@/lib/mcp/rate-limit";
import { hashMcpToken } from "@/lib/mcp/tokens";
import type * as dsaServerModule from "@/mcp/dsa-server";
import type { DSASnapshot } from "@/types/dsa";

interface StoredToken {
  id: string;
  userId: string;
  clientId: string | null;
  label: string | null;
  kind: "access" | "refresh";
  scopes: string;
  expiresAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  rotatedFrom: string | null;
  createdAt: Date;
}

const { tokenStore, snapshotStore, auditLog, createServerSpy } = vi.hoisted(() => ({
  tokenStore: new Map<string, StoredToken>(),
  snapshotStore: new Map<string, DSASnapshot>(),
  auditLog: [] as Array<{
    userId: string;
    clientId: string | null;
    tool: string;
    ok: boolean;
    durationMs: number;
  }>,
  createServerSpy: vi.fn(),
}));

vi.mock("@/db", () => ({
  isDatabaseConfigured: () => true,
  isDatabaseUnavailableError: () => false,
  getDb: () => null,
  db: {},
}));

vi.mock("@/lib/mcp/store", () => ({
  findMcpToken: vi.fn(async (tokenHash: string) => tokenStore.get(tokenHash) ?? null),
  insertMcpToken: vi.fn(
    async (input: {
      id: string;
      userId: string;
      clientId: string | null;
      label: string | null;
      kind: "access" | "refresh";
      scopes: readonly McpScope[];
      expiresAt: Date;
      rotatedFrom?: string | null;
    }) => {
      tokenStore.set(input.id, {
        id: input.id,
        userId: input.userId,
        clientId: input.clientId,
        label: input.label,
        kind: input.kind,
        scopes: serializeScopes(input.scopes),
        expiresAt: input.expiresAt,
        lastUsedAt: null,
        revokedAt: null,
        rotatedFrom: input.rotatedFrom ?? null,
        createdAt: new Date(),
      });
    },
  ),
  touchMcpToken: vi.fn(async (tokenHash: string) => {
    const row = tokenStore.get(tokenHash);
    if (row) row.lastUsedAt = new Date();
  }),
  revokeMcpTokenById: vi.fn(async (tokenHash: string) => {
    const row = tokenStore.get(tokenHash);
    if (row && !row.revokedAt) row.revokedAt = new Date();
  }),
  revokeMcpTokenFamily: vi.fn(async (userId: string, clientId: string | null) => {
    const now = new Date();
    for (const row of tokenStore.values()) {
      if (row.userId === userId && row.clientId === clientId && !row.revokedAt) {
        row.revokedAt = now;
      }
    }
  }),
  findMcpClient: vi.fn(async () => null),
  findMcpAuthorizationCode: vi.fn(async () => null),
  consumeMcpAuthorizationCode: vi.fn(async () => null),
  recordMcpAudit: vi.fn(
    async (entry: {
      userId: string;
      clientId: string | null;
      tool: string;
      ok: boolean;
      durationMs: number;
    }) => {
      auditLog.push(entry);
    },
  ),
}));

vi.mock("@/lib/dsa/service", async (importOriginal) => {
  const actual = await importOriginal<typeof dsaServiceModule>();
  return {
    ...actual,
    getDSASnapshotForOwner: vi.fn(async (ownerId?: string) => {
      const key = ownerId?.trim() || "guest-local";
      const existing = snapshotStore.get(key);
      if (existing) return existing;
      const created = createEmptyDSASnapshot();
      snapshotStore.set(key, created);
      return created;
    }),
  };
});

vi.mock("@/mcp/dsa-server", async (importOriginal) => {
  const actual = await importOriginal<typeof dsaServerModule>();
  return {
    ...actual,
    createDSAMcpServer: vi.fn((opts?: Parameters<typeof actual.createDSAMcpServer>[0]) => {
      createServerSpy(opts);
      return actual.createDSAMcpServer(opts);
    }),
  };
});

import { POST as mcpPost } from "@/app/api/mcp/route";
import { POST as tokenPost } from "@/app/api/mcp/oauth/token/route";

const MCP_URL = "https://dsa-tracker.example.com/api/mcp";
const TOKEN_URL = "https://dsa-tracker.example.com/api/mcp/oauth/token";

function seedToken(opts: {
  raw: string;
  userId: string;
  clientId?: string | null;
  kind?: "access" | "refresh";
  scopes?: readonly McpScope[];
  expiresAt?: Date;
  revokedAt?: Date | null;
}): StoredToken {
  const row: StoredToken = {
    id: hashMcpToken(opts.raw),
    userId: opts.userId,
    clientId: opts.clientId ?? null,
    label: "test-token",
    kind: opts.kind ?? "access",
    scopes: serializeScopes(opts.scopes ?? ["dsa:read", "dsa:write"]),
    expiresAt: opts.expiresAt ?? new Date(Date.now() + 3_600_000),
    lastUsedAt: null,
    revokedAt: opts.revokedAt ?? null,
    rotatedFrom: null,
    createdAt: new Date(),
  };
  tokenStore.set(row.id, row);
  return row;
}

function makeMcpRequest(
  body: Record<string, unknown>,
  token?: string,
): Request {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  return new Request(MCP_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function makeRefreshRequest(refreshToken: string, clientId?: string): Request {
  const form = new FormData();
  form.set("grant_type", "refresh_token");
  form.set("refresh_token", refreshToken);
  if (clientId) form.set("client_id", clientId);
  return new Request(TOKEN_URL, {
    method: "POST",
    body: form,
  });
}

describe("Hosted MCP route and OAuth token integration", () => {
  beforeEach(() => {
    tokenStore.clear();
    snapshotStore.clear();
    auditLog.length = 0;
    createServerSpy.mockClear();
    resetMcpRateLimits();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 with WWW-Authenticate oauth-protected-resource when Authorization is missing", async () => {
    const res = await mcpPost(
      makeMcpRequest({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "test-client", version: "1.0.0" },
        },
      }),
    );

    expect(res.status).toBe(401);
    const wwwAuth = res.headers.get("www-authenticate");
    expect(wwwAuth).toBeTruthy();
    expect(wwwAuth).toContain("Bearer");
    expect(wwwAuth).toContain("oauth-protected-resource");
  });

  it("returns 200 and serverInfo for initialize with a valid PAT", async () => {
    const pat = "dsa_pat_validtoken00000000000000000000000001";
    seedToken({ raw: pat, userId: "user-init", scopes: ["dsa:read"] });

    const res = await mcpPost(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2024-11-05",
            capabilities: {},
            clientInfo: { name: "test-client", version: "1.0.0" },
          },
        },
        pat,
      ),
    );

    expect(res.status).toBe(200);
    const payload = (await res.json()) as {
      jsonrpc: string;
      id: number;
      result?: { serverInfo?: { name?: string; version?: string } };
    };
    expect(payload.jsonrpc).toBe("2.0");
    expect(payload.id).toBe(1);
    expect(payload.result?.serverInfo?.name).toBe("dsa-tracker");
    expect(payload.result?.serverInfo?.version).toBeTruthy();
  });

  it("lists all 19 tools on tools/list", async () => {
    const pat = "dsa_pat_listtools0000000000000000000000002";
    seedToken({ raw: pat, userId: "user-tools", scopes: ["dsa:read"] });

    const res = await mcpPost(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 2,
          method: "tools/list",
          params: {},
        },
        pat,
      ),
    );

    expect(res.status).toBe(200);
    const payload = (await res.json()) as {
      result?: { tools?: Array<{ name: string }> };
    };
    expect(payload.result?.tools).toHaveLength(19);
  });

  it("enforces dsa:write and dsa:sandbox scopes on guarded tools", async () => {
    const readOnlyPat = "dsa_pat_readonly00000000000000000000000003";
    seedToken({ raw: readOnlyPat, userId: "user-ro", scopes: ["dsa:read"] });

    const writeRes = await mcpPost(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 3,
          method: "tools/call",
          params: {
            name: "dsa_update_problem",
            arguments: { problem: 1, status: "solved_clean" },
          },
        },
        readOnlyPat,
      ),
    );
    expect(writeRes.status).toBe(200);
    const writeBody = await writeRes.text();
    expect(writeBody).toContain("dsa:write");

    const rwPat = "dsa_pat_readwrite0000000000000000000000004";
    seedToken({
      raw: rwPat,
      userId: "user-rw",
      scopes: ["dsa:read", "dsa:write"],
    });

    const sandboxRes = await mcpPost(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: {
            name: "dsa_run_sandbox_tests",
            arguments: {
              problem: 1,
              language: "typescript",
              code: "export function solve() { return 1; }",
            },
          },
        },
        rwPat,
      ),
    );
    expect(sandboxRes.status).toBe(200);
    const sandboxBody = await sandboxRes.text();
    expect(sandboxBody).toContain("dsa:sandbox");
  });

  it("returns 401 for expired and revoked tokens", async () => {
    const expiredPat = "dsa_pat_expired000000000000000000000000005";
    seedToken({
      raw: expiredPat,
      userId: "user-expired",
      expiresAt: new Date(Date.now() - 60_000),
    });

    const expiredRes = await mcpPost(
      makeMcpRequest({ jsonrpc: "2.0", id: 5, method: "tools/list", params: {} }, expiredPat),
    );
    expect(expiredRes.status).toBe(401);

    const revokedPat = "dsa_pat_revoked000000000000000000000000006";
    seedToken({
      raw: revokedPat,
      userId: "user-revoked",
      revokedAt: new Date(Date.now() - 10_000),
    });

    const revokedRes = await mcpPost(
      makeMcpRequest({ jsonrpc: "2.0", id: 6, method: "tools/list", params: {} }, revokedPat),
    );
    expect(revokedRes.status).toBe(401);
  });

  it("isolates distinct users (user-a vs user-b) with separate ownerIds and no cross-talk", async () => {
    const tokenA = "dsa_pat_useralpha0000000000000000000000007";
    const tokenB = "dsa_pat_userbravo0000000000000000000000008";
    seedToken({ raw: tokenA, userId: "user-a", scopes: ["dsa:read"] });
    seedToken({ raw: tokenB, userId: "user-b", scopes: ["dsa:read"] });

    const snapA = createEmptyDSASnapshot();
    snapA.settings.dailyMinutesTarget = 45;
    snapshotStore.set("user-a", snapA);

    const snapB = createEmptyDSASnapshot();
    snapB.settings.dailyMinutesTarget = 120;
    snapshotStore.set("user-b", snapB);

    const resA = await mcpPost(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 7,
          method: "tools/call",
          params: { name: "dsa_get_settings", arguments: {} },
        },
        tokenA,
      ),
    );
    const resB = await mcpPost(
      makeMcpRequest(
        {
          jsonrpc: "2.0",
          id: 8,
          method: "tools/call",
          params: { name: "dsa_get_settings", arguments: {} },
        },
        tokenB,
      ),
    );

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);

    const jsonA = (await resA.json()) as {
      result?: { structuredContent?: { settings?: { dailyMinutesTarget?: number } } };
    };
    const jsonB = (await resB.json()) as {
      result?: { structuredContent?: { settings?: { dailyMinutesTarget?: number } } };
    };

    expect(jsonA.result?.structuredContent?.settings?.dailyMinutesTarget).toBe(45);
    expect(jsonB.result?.structuredContent?.settings?.dailyMinutesTarget).toBe(120);
    expect(createServerSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ ownerId: "user-a", hosted: true }),
    );
    expect(createServerSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ ownerId: "user-b", hosted: true }),
    );
  });

  it("rotates refresh_token and revokes the whole token family on replay", async () => {
    const rt1 = "dsa_rt_initialrefresh000000000000000000009";
    seedToken({
      raw: rt1,
      userId: "user-oauth",
      clientId: "client-1",
      kind: "refresh",
      scopes: ["dsa:read", "dsa:write"],
    });

    const rotateRes = await tokenPost(makeRefreshRequest(rt1, "client-1"));
    expect(rotateRes.status).toBe(200);
    const rotated = (await rotateRes.json()) as {
      access_token: string;
      refresh_token: string;
      token_type: string;
      scope: string;
    };
    expect(rotated.token_type).toBe("Bearer");
    expect(rotated.access_token).toMatch(/^dsa_at_/);
    expect(rotated.refresh_token).toMatch(/^dsa_rt_/);
    expect(rotated.refresh_token).not.toBe(rt1);
    expect(parseScopes(rotated.scope)).toEqual(["dsa:read", "dsa:write"]);

    // Verify the newly rotated access token works before replay.
    const okRes = await mcpPost(
      makeMcpRequest(
        { jsonrpc: "2.0", id: 9, method: "tools/list", params: {} },
        rotated.access_token,
      ),
    );
    expect(okRes.status).toBe(200);

    // Replay the already-rotated refresh token -> invalid_grant and family revocation.
    const replayRes = await tokenPost(makeRefreshRequest(rt1, "client-1"));
    expect(replayRes.status).toBe(400);
    const replayBody = (await replayRes.json()) as {
      error: string;
      error_description: string;
    };
    expect(replayBody.error).toBe("invalid_grant");

    // Both the rotated access token and rotated refresh token must now be revoked.
    const revokedAccessRes = await mcpPost(
      makeMcpRequest(
        { jsonrpc: "2.0", id: 10, method: "tools/list", params: {} },
        rotated.access_token,
      ),
    );
    expect(revokedAccessRes.status).toBe(401);

    const revokedRefreshRes = await tokenPost(
      makeRefreshRequest(rotated.refresh_token, "client-1"),
    );
    expect(revokedRefreshRes.status).toBe(400);
    const revokedRefreshBody = (await revokedRefreshRes.json()) as { error: string };
    expect(revokedRefreshBody.error).toBe("invalid_grant");
  });
});
