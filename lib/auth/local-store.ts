import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export interface LocalUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface LocalSession {
  id: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface LocalAuthToken {
  id: string;
  email: string;
  tokenHash: string;
  nextPath: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

interface LocalAuthStoreData {
  users: LocalUser[];
  sessions: LocalSession[];
  authTokens: LocalAuthToken[];
}

const STORE_PATH = path.join(process.cwd(), ".data", "auth.json");

let queue: Promise<unknown> = Promise.resolve();

function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const next = queue.then(fn, fn);
  queue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function readStore(): Promise<LocalAuthStoreData> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalAuthStoreData>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      authTokens: Array.isArray(parsed.authTokens) ? parsed.authTokens : [],
    };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "ENOENT") {
      return { users: [], sessions: [], authTokens: [] };
    }
    throw err;
  }
}

async function writeStore(data: LocalAuthStoreData): Promise<void> {
  const dir = path.dirname(STORE_PATH);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${STORE_PATH}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmpPath, STORE_PATH);
}

export function upsertLocalUser(email: string): Promise<LocalUser> {
  return serialize(async () => {
    const store = await readStore();
    const existing = store.users.find((u) => u.email === email);
    if (existing) {
      return existing;
    }
    const created: LocalUser = {
      id: crypto.randomUUID(),
      email,
      createdAt: new Date().toISOString(),
    };
    store.users.push(created);
    await writeStore(store);
    return created;
  });
}

export function createLocalSession(
  sessionId: string,
  userId: string,
  expiresAt: Date,
): Promise<LocalSession> {
  return serialize(async () => {
    const store = await readStore();
    const now = Date.now();
    // Clean up expired sessions on new session creation.
    store.sessions = store.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    const created: LocalSession = {
      id: sessionId,
      userId,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    };
    store.sessions.push(created);
    await writeStore(store);
    return created;
  });
}

export async function findLocalSessionWithUser(
  sessionId: string,
): Promise<{ userId: string; email: string } | null> {
  const store = await readStore();
  const now = Date.now();
  const session = store.sessions.find(
    (s) => s.id === sessionId && new Date(s.expiresAt).getTime() > now,
  );
  if (!session) return null;
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) return null;
  return { userId: user.id, email: user.email };
}

export function deleteLocalSession(sessionId: string): Promise<void> {
  return serialize(async () => {
    const store = await readStore();
    const before = store.sessions.length;
    store.sessions = store.sessions.filter((s) => s.id !== sessionId);
    if (store.sessions.length !== before) {
      await writeStore(store);
    }
  });
}

export function createLocalAuthToken(input: {
  id: string;
  email: string;
  tokenHash: string;
  nextPath: string;
  expiresAt: Date;
}): Promise<LocalAuthToken> {
  return serialize(async () => {
    const store = await readStore();
    const nowIso = new Date().toISOString();
    for (const existing of store.authTokens) {
      if (existing.email === input.email && existing.usedAt === null) {
        existing.usedAt = nowIso;
      }
    }
    const record: LocalAuthToken = {
      id: input.id,
      email: input.email,
      tokenHash: input.tokenHash,
      nextPath: input.nextPath,
      expiresAt: input.expiresAt.toISOString(),
      usedAt: null,
      createdAt: nowIso,
    };
    store.authTokens.push(record);
    await writeStore(store);
    return record;
  });
}

export type ClaimTokenOutcome =
  | { status: "claimed"; email: string; nextPath: string }
  | { status: "expired" }
  | { status: "invalid" };

export function claimLocalAuthTokenWithStatus(
  tokenHash: string,
): Promise<ClaimTokenOutcome> {
  return serialize(async () => {
    const store = await readStore();
    const now = new Date();
    const token = store.authTokens.find((t) => t.tokenHash === tokenHash);
    if (!token || token.usedAt !== null) {
      return { status: "invalid" };
    }
    if (new Date(token.expiresAt).getTime() <= now.getTime()) {
      return { status: "expired" };
    }
    token.usedAt = now.toISOString();
    await writeStore(store);
    return { status: "claimed", email: token.email, nextPath: token.nextPath };
  });
}

export async function claimLocalAuthToken(
  tokenHash: string,
): Promise<LocalAuthToken | null> {
  const outcome = await claimLocalAuthTokenWithStatus(tokenHash);
  if (outcome.status !== "claimed") return null;
  return {
    id: "",
    email: outcome.email,
    tokenHash,
    nextPath: outcome.nextPath,
    expiresAt: new Date().toISOString(),
    usedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
}
