import { describe, expect, it } from "vitest";

import {
  buildRedirectUrl,
  isValidCodeChallenge,
  isValidRedirectUri,
  sha256Base64Url,
  verifyPkceChallenge,
} from "@/lib/mcp/oauth";
import { checkMcpRateLimit, resetMcpRateLimits } from "@/lib/mcp/rate-limit";
import {
  MCP_SCOPES,
  normalizeRequestedScopes,
  parseScopes,
  requiredScopeForTool,
  serializeScopes,
} from "@/lib/mcp/scopes";
import {
  extractBearerToken,
  generateMcpToken,
  hashMcpToken,
  isValidMcpTokenFormat,
} from "@/lib/mcp/tokens";

function requestWithAuthorization(value: string | null): Request {
  const headers = new Headers();
  if (value !== null) headers.set("authorization", value);
  return new Request("https://example.com/api/mcp", { headers });
}

describe("PKCE S256", () => {
  const verifier = "a".repeat(43) + "0123456789";

  it("accepts a matching verifier and challenge", () => {
    const challenge = sha256Base64Url(verifier);
    expect(isValidCodeChallenge(challenge)).toBe(true);
    expect(verifyPkceChallenge(verifier, challenge)).toBe(true);
  });

  it("rejects a wrong verifier", () => {
    const challenge = sha256Base64Url(verifier);
    expect(verifyPkceChallenge(`${verifier}x`, challenge)).toBe(false);
  });

  it("rejects verifiers outside the RFC 7636 length window", () => {
    expect(verifyPkceChallenge("short", sha256Base64Url("short"))).toBe(false);
    expect(verifyPkceChallenge("a".repeat(129), sha256Base64Url("a".repeat(129)))).toBe(
      false,
    );
  });

  it("rejects malformed challenges", () => {
    expect(isValidCodeChallenge("too-short")).toBe(false);
    expect(isValidCodeChallenge("a".repeat(42))).toBe(false);
    expect(isValidCodeChallenge("a".repeat(129))).toBe(false);
    expect(isValidCodeChallenge(`${"a".repeat(43)}+`)).toBe(false);
  });
});

describe("redirect URI validation", () => {
  it("accepts HTTPS and loopback HTTP URIs", () => {
    expect(isValidRedirectUri("https://example.com/callback")).toBe(true);
    expect(isValidRedirectUri("http://localhost:6274/oauth/callback")).toBe(true);
    expect(isValidRedirectUri("http://127.0.0.1:3000/cb")).toBe(true);
    expect(isValidRedirectUri("http://[::1]:3000/cb")).toBe(true);
  });

  it("rejects plain HTTP for remote hosts", () => {
    expect(isValidRedirectUri("http://evil.com/callback")).toBe(false);
    expect(isValidRedirectUri("http://localhost.evil.com/callback")).toBe(false);
  });

  it("rejects fragments, relative paths, and non-HTTP schemes", () => {
    expect(isValidRedirectUri("https://example.com/cb#fragment")).toBe(false);
    expect(isValidRedirectUri("/callback")).toBe(false);
    expect(isValidRedirectUri("javascript:alert(1)")).toBe(false);
    expect(isValidRedirectUri("")).toBe(false);
  });
});

describe("scope handling", () => {
  it("parses known scopes and drops unknown ones", () => {
    expect(parseScopes("dsa:read dsa:write")).toEqual(["dsa:read", "dsa:write"]);
    expect(parseScopes("dsa:read admin:everything")).toEqual(["dsa:read"]);
    expect(parseScopes(null)).toEqual([]);
  });

  it("normalizes requested scopes and always includes read", () => {
    expect(normalizeRequestedScopes(["dsa:write"])).toEqual(["dsa:read", "dsa:write"]);
    expect(normalizeRequestedScopes(["unknown"])).toEqual(["dsa:read"]);
    expect(normalizeRequestedScopes(undefined)).toEqual(["dsa:read"]);
  });

  it("keeps the canonical order and serializes with spaces", () => {
    const scopes = normalizeRequestedScopes(["dsa:sandbox", "dsa:write", "dsa:read"]);
    expect(scopes).toEqual(["dsa:read", "dsa:write", "dsa:sandbox"]);
    expect(serializeScopes(scopes)).toBe("dsa:read dsa:write dsa:sandbox");
    expect(MCP_SCOPES).toEqual(["dsa:read", "dsa:write", "dsa:sandbox"]);
  });

  it("maps write and sandbox tools to their required scope", () => {
    expect(requiredScopeForTool("dsa_update_problem")).toBe("dsa:write");
    expect(requiredScopeForTool("dsa_import_backup")).toBe("dsa:write");
    expect(requiredScopeForTool("dsa_run_sandbox_tests")).toBe("dsa:sandbox");
    expect(requiredScopeForTool("dsa_list_phases")).toBeNull();
  });
});

describe("token generation and hashing", () => {
  it("generates unique, well-formed tokens with deterministic hashes", () => {
    const first = generateMcpToken("dsa_pat");
    const second = generateMcpToken("dsa_pat");

    expect(first.raw).not.toBe(second.raw);
    expect(first.raw.startsWith("dsa_pat_")).toBe(true);
    expect(isValidMcpTokenFormat(first.raw)).toBe(true);
    expect(first.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.hash).not.toBe(first.raw);
    expect(hashMcpToken(first.raw)).toBe(first.hash);
    expect(hashMcpToken(first.raw)).toBe(hashMcpToken(first.raw));
  });

  it("rejects tokens without a recognized prefix", () => {
    expect(isValidMcpTokenFormat("dsa_xx_abc")).toBe(false);
    expect(isValidMcpTokenFormat("not-a-token")).toBe(false);
  });

  it("extracts bearer tokens from the authorization header", () => {
    const token = generateMcpToken("dsa_at").raw;
    expect(extractBearerToken(requestWithAuthorization(`Bearer ${token}`))).toBe(token);
    expect(extractBearerToken(requestWithAuthorization(`bearer ${token}`))).toBe(token);
    expect(extractBearerToken(requestWithAuthorization("Basic abc"))).toBeNull();
    expect(extractBearerToken(requestWithAuthorization(null))).toBeNull();
    expect(extractBearerToken(requestWithAuthorization("Bearer malformed"))).toBeNull();
  });
});

describe("rate limiting", () => {
  it("allows up to the limit and then blocks within the window", () => {
    resetMcpRateLimits();
    const now = 1_000_000;
    for (let index = 0; index < 3; index += 1) {
      expect(checkMcpRateLimit("bucket", 3, 60_000, now).allowed).toBe(true);
    }
    const blocked = checkMcpRateLimit("bucket", 3, 60_000, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("frees the window once timestamps age out", () => {
    resetMcpRateLimits();
    const now = 2_000_000;
    for (let index = 0; index < 2; index += 1) {
      checkMcpRateLimit("bucket", 2, 60_000, now);
    }
    expect(checkMcpRateLimit("bucket", 2, 60_000, now).allowed).toBe(false);
    expect(checkMcpRateLimit("bucket", 2, 60_000, now + 60_001).allowed).toBe(true);
  });

  it("isolates buckets by key", () => {
    resetMcpRateLimits();
    const now = 3_000_000;
    expect(checkMcpRateLimit("a", 1, 60_000, now).allowed).toBe(true);
    expect(checkMcpRateLimit("a", 1, 60_000, now).allowed).toBe(false);
    expect(checkMcpRateLimit("b", 1, 60_000, now).allowed).toBe(true);
  });
});

describe("redirect URL building", () => {
  it("appends code and state without dropping existing query parameters", () => {
    const url = buildRedirectUrl("http://localhost:6274/oauth/callback?existing=1", {
      code: "abc",
      state: "xyz",
    });
    const parsed = new URL(url);
    expect(parsed.searchParams.get("existing")).toBe("1");
    expect(parsed.searchParams.get("code")).toBe("abc");
    expect(parsed.searchParams.get("state")).toBe("xyz");
  });

  it("omits undefined parameters", () => {
    const url = buildRedirectUrl("https://example.com/cb", {
      code: "abc",
      state: undefined,
    });
    expect(new URL(url).searchParams.has("state")).toBe(false);
  });
});
