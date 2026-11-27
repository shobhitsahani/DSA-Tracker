import {
  dsaBackupFileSchema,
  dsaSnapshotSchema,
  type DSABackupFile,
  type DSASnapshot,
} from "@/types/dsa";

export const DSA_BACKUP_FORMAT = "dsa-tracker-backup" as const;
export const DSA_BACKUP_VERSION = 1 as const;

export function createDSABackupFile(
  snapshot: DSASnapshot,
  exportedAt = new Date(),
): DSABackupFile {
  const validatedSnapshot = dsaSnapshotSchema.parse(snapshot);
  return dsaBackupFileSchema.parse({
    format: DSA_BACKUP_FORMAT,
    version: DSA_BACKUP_VERSION,
    exportedAt: exportedAt.toISOString(),
    data: validatedSnapshot,
  });
}

export type DSABackupParseResult =
  | { ok: true; backup: DSABackupFile }
  | { ok: false; error: string };

export function parseDSABackupFile(input: unknown): DSABackupParseResult {
  const parsed = dsaBackupFileSchema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "backup"}: ${issue.message}`)
      .join("; ");
    return { ok: false, error: message };
  }
  return { ok: true, backup: parsed.data };
}

export type DSAUndoStack = {
  undoStack: DSASnapshot[];
  maxDepth: number;
};

export function createUndoStack(maxDepth = 10): DSAUndoStack {
  return { undoStack: [], maxDepth };
}

export function pushUndoSnapshot(
  stack: DSAUndoStack,
  snapshot: DSASnapshot,
): DSAUndoStack {
  const cloned = structuredClone(snapshot);
  const next = [...stack.undoStack, cloned];
  if (next.length > stack.maxDepth) {
    next.shift();
  }
  return { ...stack, undoStack: next };
}

export function popUndoSnapshot(
  stack: DSAUndoStack,
): { snapshot: DSASnapshot | null; stack: DSAUndoStack } {
  if (stack.undoStack.length === 0) {
    return { snapshot: null, stack };
  }
  const next = [...stack.undoStack];
  const snapshot = next.pop() ?? null;
  return { snapshot, stack: { ...stack, undoStack: next } };
}
