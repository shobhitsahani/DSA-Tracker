import "server-only";

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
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
