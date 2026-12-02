import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const writeQueues = new Map<string, Promise<unknown>>();

export function getUserStorePath(userId: string): string {
  const safeId = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return join(process.cwd(), ".data", "users", `${safeId}.json`);
}

export function enqueueForStorePath<T>(
  storePath: string,
  task: () => Promise<T>,
): Promise<T> {
  const prev = writeQueues.get(storePath) ?? Promise.resolve();
  const next = prev.then(task, task);
  const settled = next.then(
    () => undefined,
    () => undefined,
  );
  writeQueues.set(storePath, settled);
  return next;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface FileLockOptions {
  timeoutMs?: number;
  staleMs?: number;
}

/**
 * Acquires an atomic cross-process lockfile (`O_CREAT | O_EXCL`) with stale-lock recovery.
 */
export async function withFileLock<T>(
  storePath: string,
  task: () => Promise<T>,
  opts?: FileLockOptions,
): Promise<T> {
  const lockPath = `${storePath}.lock`;
  const timeoutMs = opts?.timeoutMs ?? 5_000;
  const staleMs = opts?.staleMs ?? 30_000;
  const deadline = Date.now() + timeoutMs;

  await mkdir(dirname(lockPath), { recursive: true });

  let acquired = false;
  while (!acquired) {
    try {
      const handle = await open(lockPath, "wx");
      try {
        await handle.writeFile(
          JSON.stringify({ pid: process.pid, createdAt: Date.now() }),
          "utf8",
        );
      } finally {
        await handle.close();
      }
      acquired = true;
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? (error as { code?: string }).code
          : undefined;
      if (code !== "EEXIST") {
        throw error;
      }

      const lockStat = await stat(lockPath).catch(() => null);
      if (lockStat && Date.now() - lockStat.mtimeMs > staleMs) {
        await rm(lockPath, { force: true }).catch(() => undefined);
        continue;
      }

      if (Date.now() >= deadline) {
        throw new Error(`Timed out waiting for store lock at ${lockPath}`);
      }
      await sleep(15 + Math.floor(Math.random() * 15));
    }
  }

  try {
    return await task();
  } finally {
    await rm(lockPath, { force: true }).catch(() => undefined);
  }
}

export async function readJsonFileUnsafe<T extends Record<string, unknown>>(
  storePath: string,
): Promise<T> {
  try {
    const raw = await readFile(storePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as T;
    }
    return {} as T;
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return {} as T;
    }
    throw error;
  }
}

export async function writeJsonFileAtomicUnsafe(
  storePath: string,
  data: unknown,
): Promise<void> {
  await mkdir(dirname(storePath), { recursive: true });
  const tempPath = `${storePath}.tmp-${process.pid}-${randomUUID()}`;
  try {
    await writeFile(tempPath, JSON.stringify(data, null, 2), "utf8");
    await rename(tempPath, storePath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}
