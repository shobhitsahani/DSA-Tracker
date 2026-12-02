import crypto from "node:crypto";
import { and, eq, gt, isNull, lte } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, isDatabaseConfigured, isDatabaseUnavailableError } from "@/db";
import { authTokens, sessions, users } from "@/db/schema";
import {
  claimLocalAuthTokenWithStatus,
  createLocalAuthToken,
  createLocalSession,
  deleteLocalSession,
  findLocalSessionWithUser,
  upsertLocalUser,
  type ClaimTokenOutcome,
} from "./local-store";
import {
  generateToken,
  hashSessionToken,
  hashToken,
  normalizeEmail,
  sanitizeNextPath,
} from "./tokens";

export const SESSION_COOKIE_NAME = "dsa_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const MAGIC_LINK_TTL_MS = 10 * 60 * 1000;

export interface AuthSession {
  userId: string;
  email: string;
}

export class UnauthorizedError extends Error {
  readonly status = 401;

  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function buildSessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  };
}

export function buildClearSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}

export async function getSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const sessionId = hashSessionToken(rawToken);
  const db = isDatabaseConfigured() ? getDb() : null;

  if (db) {
    try {
      const now = new Date();
      const rows = await db
        .select({
          userId: users.id,
          email: users.email,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, now)))
        .limit(1);

      return rows[0] ?? null;
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
    }
  }

  return findLocalSessionWithUser(sessionId);
}

export async function requireOwnerId(): Promise<string> {
  const session = await getSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session.userId;
}

export async function upsertUserByEmail(
  rawEmail: string,
): Promise<{ id: string; email: string }> {
  const email = normalizeEmail(rawEmail);
  const db = isDatabaseConfigured() ? getDb() : null;

  if (db) {
    try {
      const existing = await db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existing[0]) {
        return existing[0];
      }

      const newId = crypto.randomUUID();
      await db
        .insert(users)
        .values({ id: newId, email })
        .onConflictDoNothing({ target: users.email });

      const inserted = await db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (inserted[0]) {
        return inserted[0];
      }
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
    }
  }

  const localUser = await upsertLocalUser(email);
  return { id: localUser.id, email: localUser.email };
}

export async function createSessionForUser(
  userId: string,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = generateToken();
  const sessionId = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const db = isDatabaseConfigured() ? getDb() : null;

  if (db) {
    try {
      const now = new Date();
      await db.delete(sessions).where(lte(sessions.expiresAt, now));
      await db.insert(sessions).values({
        id: sessionId,
        userId,
        expiresAt,
      });
      return { rawToken, expiresAt };
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
    }
  }

  await createLocalSession(sessionId, userId, expiresAt);
  return { rawToken, expiresAt };
}

export async function deleteSessionByRawToken(rawToken: string): Promise<void> {
  const sessionId = hashSessionToken(rawToken);
  const db = isDatabaseConfigured() ? getDb() : null;

  if (db) {
    try {
      await db.delete(sessions).where(eq(sessions.id, sessionId));
      return;
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
    }
  }

  await deleteLocalSession(sessionId);
}

export async function createAuthTokenRecord(input: {
  email: string;
  nextPath?: string | null;
}): Promise<{ rawToken: string; nextPath: string; expiresAt: Date }> {
  const email = normalizeEmail(input.email);
  const nextPath = sanitizeNextPath(input.nextPath);
  const rawToken = generateToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + MAGIC_LINK_TTL_MS);
  const id = crypto.randomUUID();
  const db = isDatabaseConfigured() ? getDb() : null;

  if (db) {
    try {
      const now = new Date();
      await db
        .update(authTokens)
        .set({ usedAt: now })
        .where(and(eq(authTokens.email, email), isNull(authTokens.usedAt)));

      await db.insert(authTokens).values({
        id,
        email,
        tokenHash,
        nextPath,
        expiresAt,
      });
      return { rawToken, nextPath, expiresAt };
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
    }
  }

  await createLocalAuthToken({ id, email, tokenHash, nextPath, expiresAt });
  return { rawToken, nextPath, expiresAt };
}

export async function claimAuthTokenWithStatus(
  rawToken: string,
): Promise<ClaimTokenOutcome> {
  const tokenHash = hashToken(rawToken);
  const db = isDatabaseConfigured() ? getDb() : null;

  if (db) {
    try {
      const now = new Date();
      const claimed = await db
        .update(authTokens)
        .set({ usedAt: now })
        .where(
          and(
            eq(authTokens.tokenHash, tokenHash),
            isNull(authTokens.usedAt),
            gt(authTokens.expiresAt, now),
          ),
        )
        .returning({
          email: authTokens.email,
          nextPath: authTokens.nextPath,
        });

      if (claimed[0]) {
        return {
          status: "claimed",
          email: claimed[0].email,
          nextPath: claimed[0].nextPath,
        };
      }

      const existing = await db
        .select({
          usedAt: authTokens.usedAt,
          expiresAt: authTokens.expiresAt,
        })
        .from(authTokens)
        .where(eq(authTokens.tokenHash, tokenHash))
        .limit(1);

      const row = existing[0];
      if (row && row.usedAt === null && row.expiresAt.getTime() <= now.getTime()) {
        return { status: "expired" };
      }
      return { status: "invalid" };
    } catch (err) {
      if (!isDatabaseUnavailableError(err)) {
        throw err;
      }
    }
  }

  return claimLocalAuthTokenWithStatus(tokenHash);
}

export async function claimAuthTokenRecord(
  rawToken: string,
): Promise<{ email: string; nextPath: string } | null> {
  const outcome = await claimAuthTokenWithStatus(rawToken);
  if (outcome.status !== "claimed") return null;
  return { email: outcome.email, nextPath: outcome.nextPath };
}
