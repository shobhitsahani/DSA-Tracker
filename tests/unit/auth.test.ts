import fs from "node:fs";
import path from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const cookieStore = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
  })),
}));

vi.mock("@/db", () => ({
  isDatabaseConfigured: () => false,
  getDb: () => null,
  isDatabaseUnavailableError: () => false,
}));

vi.mock("@/lib/auth/mailer", () => ({
  sendMagicLinkEmail: vi.fn(async () => undefined),
}));

import { POST as requestLinkPost } from "@/app/api/auth/request-link/route";
import { GET as verifyGet, POST as verifyPost } from "@/app/api/auth/verify/route";
import { checkMagicLinkRateLimit, resetRateLimitBuckets } from "@/lib/auth/rate-limit";
import {
  claimAuthTokenRecord,
  createAuthTokenRecord,
  createSessionForUser,
  MAGIC_LINK_TTL_MS,
  requireOwnerId,
  SESSION_COOKIE_NAME,
  UnauthorizedError,
  upsertUserByEmail,
} from "@/lib/auth/session";
import { getAuthSecret, hashToken, sanitizeNextPath } from "@/lib/auth/tokens";

const AUTH_STORE_PATH = path.join(process.cwd(), ".data", "auth.json");
let previousAuthStore: string | null = null;

beforeAll(() => {
  if (fs.existsSync(AUTH_STORE_PATH)) {
    previousAuthStore = fs.readFileSync(AUTH_STORE_PATH, "utf8");
  }
});

afterAll(() => {
  if (previousAuthStore !== null) {
    fs.mkdirSync(path.dirname(AUTH_STORE_PATH), { recursive: true });
    fs.writeFileSync(AUTH_STORE_PATH, previousAuthStore, "utf8");
  } else if (fs.existsSync(AUTH_STORE_PATH)) {
    fs.unlinkSync(AUTH_STORE_PATH);
  }
});

beforeEach(() => {
  cookieStore.clear();
  resetRateLimitBuckets();
  if (fs.existsSync(AUTH_STORE_PATH)) {
    fs.unlinkSync(AUTH_STORE_PATH);
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("sanitizeNextPath", () => {
  it("allows safe relative paths with query and hash", () => {
    expect(sanitizeNextPath("/dsa")).toBe("/dsa");
    expect(sanitizeNextPath("/backend?tab=1#phase-2")).toBe("/backend?tab=1#phase-2");
    expect(sanitizeNextPath("/ai-engineer/log")).toBe("/ai-engineer/log");
  });

  it("falls back to /dsa for null, empty, or non-slash paths", () => {
    expect(sanitizeNextPath(null)).toBe("/dsa");
    expect(sanitizeNextPath(undefined)).toBe("/dsa");
    expect(sanitizeNextPath("")).toBe("/dsa");
    expect(sanitizeNextPath("backend")).toBe("/dsa");
    expect(sanitizeNextPath("https://evil.com/dsa")).toBe("/dsa");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/dsa");
  });

  it("rejects protocol-relative paths, backslashes, and schemes", () => {
    expect(sanitizeNextPath("//evil.com")).toBe("/dsa");
    expect(sanitizeNextPath("/\\evil.com")).toBe("/dsa");
    expect(sanitizeNextPath("/backend\\evil")).toBe("/dsa");
    expect(sanitizeNextPath("/foo:bar")).toBe("/dsa");
    expect(sanitizeNextPath("/redirect?url=https://evil.com")).toBe("/dsa");
  });

  it("strips ASCII control characters before validating", () => {
    expect(sanitizeNextPath("/backend\r\n")).toBe("/backend");
    expect(sanitizeNextPath("/\u0000/evil.com")).toBe("/dsa");
  });
});

describe("token hashing, expiry, and single-use", () => {
  it("hashes tokens deterministically with HMAC-SHA256 and AUTH_SECRET", () => {
    vi.stubEnv("AUTH_SECRET", "unit-test-secret-1");
    const first = hashToken("raw-token-abc");
    const second = hashToken("raw-token-abc");
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).toBe(second);

    vi.stubEnv("AUTH_SECRET", "unit-test-secret-2");
    expect(hashToken("raw-token-abc")).not.toBe(first);
  });

  it("requires AUTH_SECRET in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_SECRET", "");
    expect(() => getAuthSecret()).toThrow(/AUTH_SECRET/);
  });

  it("claims a valid token once and rejects replay", async () => {
    const { rawToken, nextPath } = await createAuthTokenRecord({
      email: "Alice@Example.com",
      nextPath: "/backend",
    });
    expect(nextPath).toBe("/backend");

    const firstClaim = await claimAuthTokenRecord(rawToken);
    expect(firstClaim).toEqual({ email: "alice@example.com", nextPath: "/backend" });

    const replayClaim = await claimAuthTokenRecord(rawToken);
    expect(replayClaim).toBeNull();
  });

  it("rejects expired tokens", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

    const { rawToken } = await createAuthTokenRecord({
      email: "expired@example.com",
      nextPath: "/dsa",
    });

    vi.setSystemTime(new Date(Date.now() + MAGIC_LINK_TTL_MS + 1000));
    const claimed = await claimAuthTokenRecord(rawToken);
    expect(claimed).toBeNull();
  });
});

describe("rate-limiting (429)", () => {
  it("allows 5 requests per email in 15 minutes and blocks the 6th", () => {
    const now = 1_700_000_000_000;
    for (let i = 0; i < 5; i++) {
      expect(
        checkMagicLinkRateLimit("user@example.com", "1.2.3.4", now + i).allowed,
      ).toBe(true);
    }

    const blocked = checkMagicLinkRateLimit("user@example.com", "1.2.3.4", now + 10);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different email from the same IP is still allowed.
    expect(
      checkMagicLinkRateLimit("other@example.com", "1.2.3.4", now + 20).allowed,
    ).toBe(true);
  });

  it("returns 429 from POST /api/auth/request-link on the 6th request", async () => {
    for (let i = 0; i < 5; i++) {
      const req = new Request("http://localhost:3000/api/auth/request-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "10.0.0.1",
        },
        body: JSON.stringify({ email: "ratelimit@example.com", next: "/backend" }),
      });
      const res = await requestLinkPost(req);
      expect(res.status).toBe(200);
    }

    const blockedReq = new Request("http://localhost:3000/api/auth/request-link", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.1",
      },
      body: JSON.stringify({ email: "ratelimit@example.com", next: "/backend" }),
    });
    const blockedRes = await requestLinkPost(blockedReq);
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("requireOwnerId() (401)", () => {
  it("throws UnauthorizedError (401) when session cookie is missing", async () => {
    await expect(requireOwnerId()).rejects.toMatchObject({
      name: "UnauthorizedError",
      status: 401,
    });
  });

  it("throws UnauthorizedError (401) when session cookie is unknown", async () => {
    cookieStore.set(SESSION_COOKIE_NAME, "non-existent-session-token");
    await expect(requireOwnerId()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("returns 401/throws UnauthorizedError when session is valid", async () => {
    const user = await upsertUserByEmail("owner@example.com");
    const session = await createSessionForUser(user.id);
    cookieStore.set(SESSION_COOKIE_NAME, session.rawToken);

    await expect(requireOwnerId()).resolves.toBe(user.id);
  });
});

describe("premium /welcome/back URL & POST /api/auth/verify", () => {
  it("generates /welcome/back#token=... URL with 10-minute TTL and invalidates older unused links", async () => {
    expect(MAGIC_LINK_TTL_MS).toBe(10 * 60 * 1000);
    vi.stubEnv("APP_URL", "https://backend-roadmap0x.vercel.app");

    const req1 = new Request("http://localhost:3000/api/auth/request-link", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.1.1" },
      body: JSON.stringify({ email: "urltest@example.com", next: "/dsa" }),
    });
    const res1 = await requestLinkPost(req1);
    expect(res1.status).toBe(200);
    const body1 = (await res1.json()) as { devMagicLink?: string };
    expect(body1.devMagicLink).toMatch(
      /^https:\/\/backend-roadmap0x\.vercel\.app\/welcome\/back#token=[A-Za-z0-9_-]+$/,
    );
    const parsed1 = new URL(body1.devMagicLink!);
    expect(parsed1.search).toBe("");
    const token1 = new URLSearchParams(parsed1.hash.slice(1)).get("token")!;

    // Issuing a second link invalidates the first unused token.
    const req2 = new Request("http://localhost:3000/api/auth/request-link", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.1.1" },
      body: JSON.stringify({ email: "urltest@example.com", next: "/backend" }),
    });
    const res2 = await requestLinkPost(req2);
    const body2 = (await res2.json()) as { devMagicLink?: string };
    const token2 = new URLSearchParams(new URL(body2.devMagicLink!).hash.slice(1)).get(
      "token",
    )!;

    const verifyOld = await verifyPost(
      new Request("http://localhost:3000/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.1.1" },
        body: JSON.stringify({ token: token1 }),
      }),
    );
    expect(verifyOld.status).toBe(400);

    const verifyNew = await verifyPost(
      new Request("http://localhost:3000/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.1.1" },
        body: JSON.stringify({ token: token2 }),
      }),
    );
    expect(verifyNew.status).toBe(200);
    expect(await verifyNew.json()).toEqual({ success: true, redirectTo: "/backend" });
    expect(verifyNew.headers.get("set-cookie")).toContain(`${SESSION_COOKIE_NAME}=`);
  });

  it("rejects concurrent redemption, expired tokens, and GET-based token redemption", async () => {
    const { rawToken } = await createAuthTokenRecord({
      email: "concurrent@example.com",
      nextPath: "/ai-engineer",
    });

    const [r1, r2] = await Promise.all([
      verifyPost(
        new Request("http://localhost:3000/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.2.1" },
          body: JSON.stringify({ token: rawToken }),
        }),
      ),
      verifyPost(
        new Request("http://localhost:3000/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.2.1" },
          body: JSON.stringify({ token: rawToken }),
        }),
      ),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 400]);

    // Expired token returns EXPIRED_TOKEN
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    const exp = await createAuthTokenRecord({
      email: "exp@example.com",
      nextPath: "/dsa",
    });
    vi.setSystemTime(new Date(Date.now() + MAGIC_LINK_TTL_MS + 1000));
    const expRes = await verifyPost(
      new Request("http://localhost:3000/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-forwarded-for": "10.0.2.2" },
        body: JSON.stringify({ token: exp.rawToken }),
      }),
    );
    expect(expRes.status).toBe(400);
    expect(await expRes.json()).toMatchObject({
      success: false,
      error: { code: "EXPIRED_TOKEN" },
    });

    // Legacy GET never redeems tokens
    const getRes = await verifyGet(
      new Request("http://localhost:3000/api/auth/verify?token=should-not-redeem"),
    );
    expect(getRes.status).toBe(302);
    expect(getRes.headers.get("location")).toContain("/welcome/back");
    expect(getRes.headers.get("set-cookie")).toBeNull();
  });
});
