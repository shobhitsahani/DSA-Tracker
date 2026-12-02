const STORAGE_KEY = "dsa-command-recents-v1";
const MAX_RECENTS = 6;

export const DSA_RECENT_KINDS = ["problem", "page", "phase", "visualizer"] as const;
export type DSACommandRecentKind = (typeof DSA_RECENT_KINDS)[number];

export type DSACommandRecent = {
  id: string;
  kind: DSACommandRecentKind;
  label: string;
  href: string;
  problemId?: number;
  visitedAt: number;
};

export type DSACommandRecentInput = Omit<DSACommandRecent, "visitedAt">;

function isRecentKind(value: unknown): value is DSACommandRecentKind {
  return (
    typeof value === "string" && (DSA_RECENT_KINDS as readonly string[]).includes(value)
  );
}

function isRecent(value: unknown): value is DSACommandRecent {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    entry.id.length > 0 &&
    isRecentKind(entry.kind) &&
    typeof entry.label === "string" &&
    entry.label.length > 0 &&
    typeof entry.href === "string" &&
    entry.href.length > 0 &&
    typeof entry.visitedAt === "number" &&
    (entry.problemId === undefined ||
      (typeof entry.problemId === "number" && Number.isInteger(entry.problemId)))
  );
}

/** Reads the locally stored palette history. Safe on the server and in private mode. */
export function readDSACommandRecents(): DSACommandRecent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecent).slice(0, MAX_RECENTS);
  } catch {
    return [];
  }
}

/** Records a DSA page, phase, problem, or visualizer in the palette history. */
export function recordDSACommandRecent(input: DSACommandRecentInput): void {
  if (typeof window === "undefined") return;
  try {
    const next: DSACommandRecent = {
      ...input,
      visitedAt: Date.now(),
    };
    const existing = readDSACommandRecents().filter(
      (entry) => entry.kind !== input.kind || entry.id !== input.id,
    );
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([next, ...existing].slice(0, MAX_RECENTS)),
    );
  } catch {
    // Recent history is a convenience; storage failures must not block commands.
  }
}
