import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";

let stdioRedirected = false;
let envLoaded = false;

/**
 * Redirects `console.log`, `console.info`, and `console.debug` to `console.error`
 * so stdout remains strictly reserved for MCP stdio JSON-RPC frames.
 */
export function redirectConsoleToStderr(): void {
  if (stdioRedirected) return;
  stdioRedirected = true;
  const toStderr = (...args: unknown[]) => {
    console.error(...args);
  };
  console.log = toStderr;
  console.info = toStderr;
  console.debug = toStderr;
}

/**
 * Resolves the repository root from `import.meta.url` by walking upward for `package.json`.
 */
export function resolveProjectRoot(fromUrl: string = import.meta.url): string {
  let current = dirname(fileURLToPath(fromUrl));
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(join(current, "package.json"))) {
      return current;
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return resolve(dirname(fileURLToPath(fromUrl)), "..");
}

/**
 * Loads `.env` and `.env.local` from the project root with `quiet: true`.
 */
export function loadProjectEnv(projectRoot = resolveProjectRoot()): void {
  if (envLoaded) return;
  envLoaded = true;
  process.env.DOTENV_CONFIG_QUIET = "true";
  for (const filename of [".env", ".env.local"]) {
    const fullPath = join(projectRoot, filename);
    if (existsSync(fullPath)) {
      loadDotenv({ path: fullPath, quiet: true });
    }
  }
}

export interface Clock {
  now(): Date;
  todayKey(): string;
  timezone: string;
}

function resolveValidTimezone(candidate?: string): string {
  const tz = candidate?.trim();
  if (tz) {
    try {
      new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
      return tz;
    } catch {
      console.error(
        `[mcp-runtime] Invalid DSA_TIMEZONE "${tz}", falling back to system timezone.`,
      );
    }
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/**
 * Creates a deterministic-capable Clock honoring `DSA_NOW` and `DSA_TIMEZONE`.
 */
export function createClock(opts?: { nowOverride?: string; timezone?: string }): Clock {
  const timezone = resolveValidTimezone(opts?.timezone ?? process.env.DSA_TIMEZONE);
  const nowOverride = (opts?.nowOverride ?? process.env.DSA_NOW)?.trim();

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return {
    timezone,
    now(): Date {
      if (nowOverride) {
        const parsed = new Date(nowOverride);
        if (!Number.isNaN(parsed.getTime())) {
          return parsed;
        }
        console.error(
          `[mcp-runtime] Invalid DSA_NOW "${nowOverride}", using system clock.`,
        );
      }
      return new Date();
    },
    todayKey(): string {
      return formatter.format(this.now());
    },
  };
}

export type DSAStoreMode = "postgres" | "local-override" | "local-user";

export interface MCPRuntimeConfig {
  projectRoot: string;
  storeMode: DSAStoreMode;
  ownerId: string;
  storePath: string | null;
  databaseConfigured: boolean;
  sandboxConfigured: boolean;
  webBaseUrl: string;
  timezone: string;
}

export function getStoreMode(): DSAStoreMode {
  if (process.env.DATABASE_URL?.trim()) return "postgres";
  if (process.env.DSA_STORE_PATH?.trim()) return "local-override";
  return "local-user";
}

export interface RuntimeOptions {
  /** Overrides `DSA_OWNER_ID` for hosted, per-request runtimes. */
  ownerId?: string;
  /** Hosted mode: skip stdio console redirection, dotenv loading, and fs walks. */
  hosted?: boolean;
}

export function getRuntimeConfig(
  clock = createClock(),
  opts?: RuntimeOptions,
): MCPRuntimeConfig {
  const projectRoot = opts?.hosted ? process.cwd() : resolveProjectRoot();
  return {
    projectRoot,
    storeMode: getStoreMode(),
    ownerId: opts?.ownerId?.trim() || process.env.DSA_OWNER_ID?.trim() || "guest-local",
    storePath: process.env.DSA_STORE_PATH?.trim() || null,
    databaseConfigured: Boolean(process.env.DATABASE_URL?.trim()),
    sandboxConfigured: Boolean(process.env.E2B_API_KEY?.trim()),
    webBaseUrl: process.env.DSA_WEB_BASE_URL?.trim() || "http://localhost:3000",
    timezone: clock.timezone,
  };
}

/**
 * Initializes stdio safety and loads project environment variables.
 * Call this before importing modules that may read env vars or log.
 */
export function bootstrapMCPRuntime(opts: RuntimeOptions = {}): {
  clock: Clock;
  config: MCPRuntimeConfig;
} {
  if (!opts.hosted) {
    redirectConsoleToStderr();
    const projectRoot = resolveProjectRoot();
    loadProjectEnv(projectRoot);
  }
  const clock = createClock();
  const config = getRuntimeConfig(clock, opts);
  return { clock, config };
}

/**
 * Registers SIGINT, SIGTERM, and stdin close handlers for graceful shutdown.
 */
export function registerShutdownHandlers(
  onShutdown?: () => Promise<void> | void,
): () => void {
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      await onShutdown?.();
      if (process.env.DATABASE_URL?.trim()) {
        const { sql } = await import("@/db");
        if (sql) {
          await sql.end({ timeout: 5 });
        }
      }
    } catch (error) {
      console.error(`[mcp-runtime] Error during ${signal} shutdown:`, error);
    } finally {
      process.exit(0);
    }
  };

  const onSigInt = () => void shutdown("SIGINT");
  const onSigTerm = () => void shutdown("SIGTERM");
  const onStdinEnd = () => void shutdown("stdin-end");

  process.on("SIGINT", onSigInt);
  process.on("SIGTERM", onSigTerm);
  process.stdin.on("end", onStdinEnd);

  return () => {
    process.off("SIGINT", onSigInt);
    process.off("SIGTERM", onSigTerm);
    process.stdin.off("end", onStdinEnd);
  };
}
