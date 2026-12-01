import crypto from "node:crypto";

const DEV_FALLBACK_SECRET = "dsa-tracker-dev-only-auth-secret-change-in-production";
const DEFAULT_NEXT_PATH = "/dsa";

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length > 0) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable is required in production.");
  }
  return DEV_FALLBACK_SECRET;
}

export function generateToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/** Validates that a raw magic-link token matches URL-safe base64 (min 32 bytes). */
export function isValidTokenFormat(rawToken: string): boolean {
  return /^[A-Za-z0-9_-]{32,128}$/.test(rawToken);
}

/** HMAC-SHA256 hash for magic-link tokens using AUTH_SECRET. */
export function hashToken(rawToken: string): string {
  return crypto.createHmac("sha256", getAuthSecret()).update(rawToken).digest("hex");
}

/** SHA-256 hash for high-entropy session cookie tokens. */
export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Sanitizes a post-login redirect path to prevent open redirects.
 * Must start with `/`, must not start with `//` or `/\`, must not contain a scheme,
 * and strips ASCII control characters. Falls back to `/dsa`.
 */
export function sanitizeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== "string") return DEFAULT_NEXT_PATH;

  // Strip ASCII control characters (0x00-0x1F, 0x7F) and trim whitespace.
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned.startsWith("/")) return DEFAULT_NEXT_PATH;
  if (cleaned.startsWith("//") || cleaned.startsWith("/\\") || cleaned.includes("\\")) {
    return DEFAULT_NEXT_PATH;
  }

  // Reject any colon in the path segment (e.g. /foo:bar) or URI scheme (://).
  const pathPart = cleaned.split(/[?#]/, 1)[0] ?? "";
  if (pathPart.includes(":") || cleaned.includes("://")) {
    return DEFAULT_NEXT_PATH;
  }

  try {
    const parsed = new URL(cleaned, "http://localhost");
    if (parsed.origin !== "http://localhost") {
      return DEFAULT_NEXT_PATH;
    }
    if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
      return DEFAULT_NEXT_PATH;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return DEFAULT_NEXT_PATH;
  }
}
