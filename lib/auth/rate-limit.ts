const WINDOW_MS = 15 * 60 * 1000;
const MAX_EMAIL_REQUESTS = 5;
const MAX_IP_REQUESTS = 25;
const MAX_VERIFY_IP_REQUESTS = 30;

const emailHits = new Map<string, number[]>();
const ipHits = new Map<string, number[]>();
const verifyIpHits = new Map<string, number[]>();

function pruneAndCount(map: Map<string, number[]>, key: string, now: number): number[] {
  const cutoff = now - WINDOW_MS;
  const existing = map.get(key) ?? [];
  const active = existing.filter((ts) => ts > cutoff);
  if (active.length > 0) {
    map.set(key, active);
  } else {
    map.delete(key);
  }
  return active;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

/**
 * Sliding-window rate limiter:
 * - Max 5 magic-link requests per normalized email per 15-minute window
 * - Basic IP sliding window guard (25 requests per 15 minutes)
 */
export function checkMagicLinkRateLimit(
  normalizedEmail: string,
  ip: string,
  now = Date.now(),
): RateLimitResult {
  const emailTimestamps = pruneAndCount(emailHits, normalizedEmail, now);
  if (emailTimestamps.length >= MAX_EMAIL_REQUESTS) {
    const oldest = emailTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  const ipKey = ip || "unknown";
  const ipTimestamps = pruneAndCount(ipHits, ipKey, now);
  if (ipTimestamps.length >= MAX_IP_REQUESTS) {
    const oldest = ipTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  emailTimestamps.push(now);
  emailHits.set(normalizedEmail, emailTimestamps);

  ipTimestamps.push(now);
  ipHits.set(ipKey, ipTimestamps);

  return { allowed: true };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Rate-limit token verification attempts per IP (max 30 per 15 minutes). */
export function checkVerifyRateLimit(ip: string, now = Date.now()): RateLimitResult {
  const ipKey = ip || "unknown";
  const timestamps = pruneAndCount(verifyIpHits, ipKey, now);
  if (timestamps.length >= MAX_VERIFY_IP_REQUESTS) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  timestamps.push(now);
  verifyIpHits.set(ipKey, timestamps);
  return { allowed: true };
}

/** Test-only helper to reset in-memory rate limit buckets. */
export function resetRateLimitBuckets(): void {
  emailHits.clear();
  ipHits.clear();
  verifyIpHits.clear();
}
