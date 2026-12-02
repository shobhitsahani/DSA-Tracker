import crypto from "node:crypto";

import { hashSessionToken } from "@/lib/auth/tokens";

export type McpTokenPrefix = "dsa_at" | "dsa_rt" | "dsa_pat";

export const MCP_TOKEN_PREFIXES: readonly McpTokenPrefix[] = [
  "dsa_at",
  "dsa_rt",
  "dsa_pat",
];

const MCP_TOKEN_PATTERN = /^dsa_(?:at|rt|pat)_[A-Za-z0-9_-]{32,128}$/;

export interface GeneratedMcpToken {
  raw: string;
  hash: string;
}

/** Creates a high-entropy token and the SHA-256 hash stored at rest. */
export function generateMcpToken(prefix: McpTokenPrefix): GeneratedMcpToken {
  const raw = `${prefix}_${crypto.randomBytes(32).toString("base64url")}`;
  return { raw, hash: hashMcpToken(raw) };
}

export function hashMcpToken(raw: string): string {
  return hashSessionToken(raw);
}

export function isValidMcpTokenFormat(raw: string): boolean {
  return MCP_TOKEN_PATTERN.test(raw);
}

/** Extracts a bearer token from an `Authorization` header. */
export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1]?.trim();
  return token && isValidMcpTokenFormat(token) ? token : null;
}
