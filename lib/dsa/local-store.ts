import { join } from "node:path";

import {
  enqueueForStorePath,
  getUserStorePath,
  readJsonFileUnsafe,
  writeJsonFileAtomicUnsafe,
} from "@/lib/user-local-store";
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
): Promise<DSASnapshot> {
  const validated = dsaSnapshotSchema.parse({
    ...snapshot,
    updatedAt: new Date().toISOString(),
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
    writeSnapshotAtomicUnsafe(storePath, snapshot, false),
  );
}

export async function updateLocalDSASnapshot(
  updater: (current: DSASnapshot) => DSASnapshot | Promise<DSASnapshot>,
  storePath = getDefaultDSAStorePath(),
): Promise<DSASnapshot> {
  return enqueueForStorePath(storePath, async () => {
    const current = await readSnapshotUnsafe(storePath, false);
    const next = await updater(current);
    return writeSnapshotAtomicUnsafe(storePath, next, false);
  });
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
    writeSnapshotAtomicUnsafe(storePath, snapshot, sharded),
  );
}

export async function updateLocalDSASnapshotForUser(
  ownerId: string,
  updater: (current: DSASnapshot) => DSASnapshot | Promise<DSASnapshot>,
): Promise<DSASnapshot> {
  const storePath = getDefaultDSAStorePath(ownerId);
  const sharded = isShardedUserPath(ownerId);
  return enqueueForStorePath(storePath, async () => {
    const current = await readSnapshotUnsafe(storePath, sharded);
    const next = await updater(current);
    return writeSnapshotAtomicUnsafe(storePath, next, sharded);
  });
}
