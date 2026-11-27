import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import {
  dsaSnapshotSchema,
  studyGoalSettingsSchema,
  type DSASnapshot,
} from "@/types/dsa";

export function getDefaultDSAStorePath(): string {
  return process.env.DSA_STORE_PATH?.trim() || join(process.cwd(), ".data", "dsa-store.json");
}

export function createEmptyDSASnapshot(now = new Date()): DSASnapshot {
  return {
    problems: {},
    problemAttempts: [],
    revisionAttempts: [],
    lessons: {},
    dailyActivity: {},
    settings: studyGoalSettingsSchema.parse({}),
    mockInterviews: [],
    updatedAt: now.toISOString(),
  };
}

const writeQueues = new Map<string, Promise<unknown>>();

function enqueueForPath<T>(storePath: string, task: () => Promise<T>): Promise<T> {
  const prev = writeQueues.get(storePath) ?? Promise.resolve();
  const next = prev.then(task, task);
  const settled = next.then(
    () => undefined,
    () => undefined,
  );
  writeQueues.set(storePath, settled);
  return next;
}

async function readSnapshotUnsafe(storePath: string): Promise<DSASnapshot> {
  try {
    const raw = await readFile(storePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    const result = dsaSnapshotSchema.safeParse(parsed);
    if (result.success) {
      return result.data;
    }
    throw new Error(`Invalid DSA store format at ${storePath}: ${result.error.message}`);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return createEmptyDSASnapshot();
    }
    throw error;
  }
}

async function writeSnapshotAtomicUnsafe(
  storePath: string,
  snapshot: DSASnapshot,
): Promise<DSASnapshot> {
  const validated = dsaSnapshotSchema.parse({
    ...snapshot,
    updatedAt: new Date().toISOString(),
  });
  const dir = dirname(storePath);
  await mkdir(dir, { recursive: true });
  const tempPath = `${storePath}.tmp-${process.pid}-${randomUUID()}`;
  try {
    await writeFile(tempPath, JSON.stringify(validated, null, 2), "utf8");
    await rename(tempPath, storePath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
  return validated;
}

export async function readLocalDSASnapshot(
  storePath = getDefaultDSAStorePath(),
): Promise<DSASnapshot> {
  return enqueueForPath(storePath, () => readSnapshotUnsafe(storePath));
}

export async function writeLocalDSASnapshot(
  snapshot: DSASnapshot,
  storePath = getDefaultDSAStorePath(),
): Promise<DSASnapshot> {
  return enqueueForPath(storePath, () => writeSnapshotAtomicUnsafe(storePath, snapshot));
}

export async function updateLocalDSASnapshot(
  updater: (current: DSASnapshot) => DSASnapshot | Promise<DSASnapshot>,
  storePath = getDefaultDSAStorePath(),
): Promise<DSASnapshot> {
  return enqueueForPath(storePath, async () => {
    const current = await readSnapshotUnsafe(storePath);
    const next = await updater(current);
    return writeSnapshotAtomicUnsafe(storePath, next);
  });
}
