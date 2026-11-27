import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL?.trim() || "";

export function isDatabaseConfigured(): boolean {
  return connectionString.length > 0;
}

const globalForDb = globalThis as unknown as {
  postgresClient?: ReturnType<typeof postgres>;
};

export const sql = connectionString
  ? (globalForDb.postgresClient ??
    postgres(connectionString, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    }))
  : null;

if (sql && process.env.NODE_ENV !== "production") {
  globalForDb.postgresClient = sql;
}

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

const unconfiguredDb = new Proxy({} as DrizzleDb, {
  get() {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
  },
});

export const db: DrizzleDb = sql ? drizzle(sql, { schema }) : unconfiguredDb;

export function getDb(): DrizzleDb | null {
  return sql ? db : null;
}

/**
 * Returns true if an error is a Postgres connectivity/unavailability error
 * so dual-mode server helpers can fall back to the local JSON store.
 */
export function isDatabaseUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; cause?: unknown };
  const code = err.code ?? "";
  if (
    [
      "ECONNREFUSED",
      "ENOTFOUND",
      "ETIMEDOUT",
      "EHOSTUNREACH",
      "ECONNRESET",
      "CONNECT_TIMEOUT",
      "57P01",
      "57P02",
      "57P03",
    ].includes(code)
  ) {
    return true;
  }
  const msg = (err.message ?? "").toLowerCase();
  if (
    msg.includes("econnrefused") ||
    msg.includes("database_url is not set") ||
    msg.includes("connection terminated") ||
    msg.includes("connect_timeout")
  ) {
    return true;
  }
  if (err.cause && err.cause !== error) {
    return isDatabaseUnavailableError(err.cause);
  }
  return false;
}
