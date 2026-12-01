import { join } from "node:path";

import { RoadmapError } from "@/lib/errors";
import {
  enqueueForStorePath,
  getUserStorePath,
  readJsonFileUnsafe,
  withFileLock,
  writeJsonFileAtomicUnsafe,
} from "@/lib/json-file-store";
import {
  dsaSnapshotSchema,
  studyGoalSettingsSchema,
  type DSASnapshot,
} from "@/types/dsa";

export function getDefaultDSAStorePath(ownerId?: string): string {
  const override = process.env.DSA_STORE_PATH?.trim();
  if (override) return override;
  if (ownerId) return getUserStorePath(ownerId);
  return join(process.cwd(), ".data", "dsa-store.json");
}

function isShardedUserPath(ownerId?: string): boolean {
  return Boolean(ownerId && !process.env.DSA_STORE_PATH?.trim());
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

async function readSnapshotUnsafe(
  storePath: string,
  sharded: boolean,
): Promise<DSASnapshot> {
  const raw = await readJsonFileUnsafe<Record<string, unknown>>(storePath);
  if (sharded) {
    if (raw.dsa === undefined) {
      return createEmptyDSASnapshot();
    }
    const result = dsaSnapshotSchema.safeParse(raw.dsa);
    if (result.success) {
      return result.data;
    }
    throw new Error(`Invalid DSA store format at ${storePath}: ${result.error.message}`);
  }

  if (Object.keys(raw).length === 0) {
    return createEmptyDSASnapshot();
  }
  const result = dsaSnapshotSchema.safeParse(raw);
  if (result.success) {
    return result.data;
  }
  throw new Error(`Invalid DSA store format at ${storePath}: ${result.error.message}`);
}

async function writeSnapshotAtomicUnsafe(
  storePath: string,
  snapshot: DSASnapshot,
  sharded: boolean,
  now = new Date(),
): Promise<DSASnapshot> {
  const validated = dsaSnapshotSchema.parse({
    ...snapshot,
    updatedAt: now.toISOString(),
  });
  if (sharded) {
    const existing = await readJsonFileUnsafe<Record<string, unknown>>(storePath);
    await writeJsonFileAtomicUnsafe(storePath, {
      ...existing,
      dsa: validated,
    });
    return validated;
  }
  await writeJsonFileAtomicUnsafe(storePath, validated);
  return validated;
}

export interface LocalStoreUpdateOptions {
  expectedUpdatedAt?: string;
  now?: Date;
}

function assertNoSnapshotConflict(
  current: DSASnapshot,
  expectedUpdatedAt?: string,
): void {
  if (expectedUpdatedAt && current.updatedAt !== expectedUpdatedAt) {
    throw new RoadmapError(
      `Snapshot conflict: expected updatedAt ${expectedUpdatedAt}, found ${current.updatedAt}.`,
      409,
      "SNAPSHOT_CONFLICT",
    );
  }
}

export async function readLocalDSASnapshot(
  storePath = getDefaultDSAStorePath(),
): Promise<DSASnapshot> {
  return enqueueForStorePath(storePath, () => readSnapshotUnsafe(storePath, false));
}

export async function writeLocalDSASnapshot(
  snapshot: DSASnapshot,
  storePath = getDefaultDSAStorePath(),
): Promise<DSASnapshot> {
  return enqueueForStorePath(storePath, () =>
    withFileLock(storePath, () => writeSnapshotAtomicUnsafe(storePath, snapshot, false)),
  );
}

export async function updateLocalDSASnapshot(
  updater: (current: DSASnapshot) => DSASnapshot | Promise<DSASnapshot>,
  storePath = getDefaultDSAStorePath(),
  opts?: LocalStoreUpdateOptions,
): Promise<DSASnapshot> {
  return enqueueForStorePath(storePath, () =>
    withFileLock(storePath, async () => {
      const current = await readSnapshotUnsafe(storePath, false);
      assertNoSnapshotConflict(current, opts?.expectedUpdatedAt);
      const next = await updater(current);
      return writeSnapshotAtomicUnsafe(storePath, next, false, opts?.now);
    }),
  );
}

export async function readLocalDSASnapshotForUser(ownerId: string): Promise<DSASnapshot> {
  const storePath = getDefaultDSAStorePath(ownerId);
  const sharded = isShardedUserPath(ownerId);
  return enqueueForStorePath(storePath, () => readSnapshotUnsafe(storePath, sharded));
}

export async function writeLocalDSASnapshotForUser(
  ownerId: string,
  snapshot: DSASnapshot,
): Promise<DSASnapshot> {
  const storePath = getDefaultDSAStorePath(ownerId);
  const sharded = isShardedUserPath(ownerId);
  return enqueueForStorePath(storePath, () =>
    withFileLock(storePath, () =>
      writeSnapshotAtomicUnsafe(storePath, snapshot, sharded),
    ),
  );
}

export async function updateLocalDSASnapshotForUser(
  ownerId: string,
  updater: (current: DSASnapshot) => DSASnapshot | Promise<DSASnapshot>,
  opts?: LocalStoreUpdateOptions,
): Promise<DSASnapshot> {
  const storePath = getDefaultDSAStorePath(ownerId);
  const sharded = isShardedUserPath(ownerId);
  return enqueueForStorePath(storePath, () =>
    withFileLock(storePath, async () => {
      const current = await readSnapshotUnsafe(storePath, sharded);
      assertNoSnapshotConflict(current, opts?.expectedUpdatedAt);
      const next = await updater(current);
      return writeSnapshotAtomicUnsafe(storePath, next, sharded, opts?.now);
    }),
  );
}
