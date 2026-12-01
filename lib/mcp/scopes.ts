export const MCP_SCOPES = ["dsa:read", "dsa:write", "dsa:sandbox"] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

export const DEFAULT_MCP_SCOPES: readonly McpScope[] = ["dsa:read", "dsa:write"];

const MCP_SCOPE_SET = new Set<string>(MCP_SCOPES);

export function isMcpScope(value: string): value is McpScope {
  return MCP_SCOPE_SET.has(value);
}

/** Parses a space-delimited scope string, dropping unknown values. */
export function parseScopes(raw: string | null | undefined): McpScope[] {
  if (!raw) return [];
  const seen = new Set<McpScope>();
  for (const part of raw.split(/\s+/)) {
    if (isMcpScope(part)) seen.add(part);
  }
  return [...seen];
}

/** Validates requested scopes and always includes `dsa:read`. */
export function normalizeRequestedScopes(
  requested: readonly string[] | null | undefined,
): McpScope[] {
  const seen = new Set<McpScope>(["dsa:read"]);
  for (const part of requested ?? []) {
    if (isMcpScope(part)) seen.add(part);
  }
  return MCP_SCOPES.filter((scope) => seen.has(scope));
}

export function serializeScopes(scopes: readonly McpScope[]): string {
  return scopes.join(" ");
}

const WRITE_TOOLS = new Set([
  "dsa_update_problem",
  "dsa_record_revision",
  "dsa_update_lesson_progress",
  "dsa_update_settings",
  "dsa_import_backup",
  "dsa_start_mock_interview",
]);

/** Returns the scope a tool needs, or `null` when it only reads. */
export function requiredScopeForTool(toolName: string): McpScope | null {
  if (toolName === "dsa_run_sandbox_tests") return "dsa:sandbox";
  if (WRITE_TOOLS.has(toolName)) return "dsa:write";
  return null;
}
