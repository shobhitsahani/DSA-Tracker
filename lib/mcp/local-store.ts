import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import type { McpScope } from "./scopes";
import { serializeScopes } from "./scopes";

export interface LocalMcpTokenRecord {
  id: string;
  userId: string;
  clientId: string | null;
  label: string | null;
  kind: "access" | "refresh";
  scopes: string;
  expiresAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  rotatedFrom: string | null;
  createdAt: string;
}

export interface LocalMcpClientRecord {
  id: string;
  name: string;
  redirectUris: string[];
  createdAt: string;
}

export interface LocalMcpAuthorizationCodeRecord {
  id: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string;
  resource: string | null;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

interface LocalMcpStoreData {
  tokens: LocalMcpTokenRecord[];
  clients: LocalMcpClientRecord[];
  authorizationCodes: LocalMcpAuthorizationCodeRecord[];
}

const STORE_PATH = path.join(process.cwd(), ".data", "mcp.json");

let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function readStore(): Promise<LocalMcpStoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalMcpStoreData>;
    return {
      tokens: Array.isArray(parsed.tokens) ? parsed.tokens : [],
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      authorizationCodes: Array.isArray(parsed.authorizationCodes)
        ? parsed.authorizationCodes
        : [],
    };
  } catch (err) {
    if ((err as { code?: string }).code === "ENOENT") {
      return { tokens: [], clients: [], authorizationCodes: [] };
    }
    throw err;
  }
}

async function writeStore(data: LocalMcpStoreData): Promise<void> {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  const tmpPath = `${STORE_PATH}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, STORE_PATH);
}

function hydrateToken(row: LocalMcpTokenRecord) {
  return {
    id: row.id,
    userId: row.userId,
    clientId: row.clientId,
    label: row.label,
    kind: row.kind,
    scopes: row.scopes,
    expiresAt: new Date(row.expiresAt),
    lastUsedAt: row.lastUsedAt ? new Date(row.lastUsedAt) : null,
    revokedAt: row.revokedAt ? new Date(row.revokedAt) : null,
    rotatedFrom: row.rotatedFrom,
    createdAt: new Date(row.createdAt),
  };
}

export async function findLocalMcpToken(tokenHash: string) {
  const store = await readStore();
  const row = store.tokens.find((t) => t.id === tokenHash);
  return row ? hydrateToken(row) : null;
}

export function insertLocalMcpToken(input: {
  id: string;
  userId: string;
  clientId: string | null;
  label: string | null;
  kind: "access" | "refresh";
  scopes: readonly McpScope[];
  expiresAt: Date;
  rotatedFrom?: string | null;
}) {
  return serialize(async () => {
    const store = await readStore();
    store.tokens.push({
      id: input.id,
      userId: input.userId,
      clientId: input.clientId,
      label: input.label,
      kind: input.kind,
      scopes: serializeScopes(input.scopes),
      expiresAt: input.expiresAt.toISOString(),
      lastUsedAt: null,
      revokedAt: null,
      rotatedFrom: input.rotatedFrom ?? null,
      createdAt: new Date().toISOString(),
    });
    await writeStore(store);
  });
}

export function touchLocalMcpToken(tokenHash: string): Promise<void> {
  return serialize(async () => {
    const store = await readStore();
    const row = store.tokens.find((t) => t.id === tokenHash);
    if (!row) return;
    const cutoff = Date.now() - 60_000;
    if (!row.lastUsedAt || new Date(row.lastUsedAt).getTime() < cutoff) {
      row.lastUsedAt = new Date().toISOString();
      await writeStore(store);
    }
  });
}

export async function listLocalUserMcpTokens(userId: string) {
  const store = await readStore();
  return store.tokens
    .filter((t) => t.userId === userId && t.kind === "access")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(hydrateToken);
}

export function revokeLocalMcpTokenById(tokenHash: string): Promise<void> {
  return serialize(async () => {
    const store = await readStore();
    const row = store.tokens.find((t) => t.id === tokenHash && t.revokedAt === null);
    if (!row) return;
    row.revokedAt = new Date().toISOString();
    await writeStore(store);
  });
}

export function revokeLocalUserMcpToken(
  userId: string,
  tokenHash: string,
): Promise<boolean> {
  return serialize(async () => {
    const store = await readStore();
    const row = store.tokens.find(
      (t) => t.id === tokenHash && t.userId === userId && t.revokedAt === null,
    );
    if (!row) return false;
    row.revokedAt = new Date().toISOString();
    await writeStore(store);
    return true;
  });
}

export function revokeLocalMcpTokenFamily(
  userId: string,
  clientId: string | null,
): Promise<void> {
  return serialize(async () => {
    const store = await readStore();
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const row of store.tokens) {
      if (
        row.userId === userId &&
        row.revokedAt === null &&
        (clientId ? row.clientId === clientId : row.clientId === null)
      ) {
        row.revokedAt = nowIso;
        changed = true;
      }
    }
    if (changed) {
      await writeStore(store);
    }
  });
}

export function insertLocalMcpClient(input: {
  id: string;
  name: string;
  redirectUris: string[];
}): Promise<void> {
  return serialize(async () => {
    const store = await readStore();
    store.clients.push({
      id: input.id,
      name: input.name,
      redirectUris: input.redirectUris,
      createdAt: new Date().toISOString(),
    });
    await writeStore(store);
  });
}

export async function findLocalMcpClient(clientId: string) {
  const store = await readStore();
  const row = store.clients.find((c) => c.id === clientId);
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    redirectUris: row.redirectUris,
    createdAt: new Date(row.createdAt),
  };
}

export function insertLocalMcpAuthorizationCode(input: {
  id: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: readonly McpScope[];
  resource: string | null;
  expiresAt: Date;
}): Promise<void> {
  return serialize(async () => {
    const store = await readStore();
    store.authorizationCodes.push({
      id: input.id,
      clientId: input.clientId,
      userId: input.userId,
      redirectUri: input.redirectUri,
      codeChallenge: input.codeChallenge,
      scopes: serializeScopes(input.scopes),
      resource: input.resource,
      expiresAt: input.expiresAt.toISOString(),
      usedAt: null,
      createdAt: new Date().toISOString(),
    });
    await writeStore(store);
  });
}

export async function findLocalMcpAuthorizationCode(codeHash: string) {
  const store = await readStore();
  const row = store.authorizationCodes.find((c) => c.id === codeHash);
  if (!row) return null;
  return {
    ...row,
    expiresAt: new Date(row.expiresAt),
    usedAt: row.usedAt ? new Date(row.usedAt) : null,
    createdAt: new Date(row.createdAt),
  };
}

export function consumeLocalMcpAuthorizationCode(codeHash: string) {
  return serialize(async () => {
    const store = await readStore();
    const now = new Date();
    const row = store.authorizationCodes.find(
      (c) =>
        c.id === codeHash &&
        c.usedAt === null &&
        new Date(c.expiresAt).getTime() > now.getTime(),
    );
    if (!row) return null;
    row.usedAt = now.toISOString();
    await writeStore(store);
    return {
      ...row,
      expiresAt: new Date(row.expiresAt),
      usedAt: now,
      createdAt: new Date(row.createdAt),
    };
  });
}
