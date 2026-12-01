const buckets = new Map<string, number[]>();
const MAX_BUCKETS = 5000;

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Sliding-window limiter for hosted MCP traffic.
 *
 * In-memory by design: it protects a single warm instance from runaway loops.
 * Cold starts reset the window, which is acceptable for this deployment size.
 */
export function checkMcpRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): RateLimitDecision {
  const cutoff = now - windowMs;
  const hits = (buckets.get(key) ?? []).filter((timestamp) => timestamp > cutoff);

  if (hits.length >= limit) {
    buckets.set(key, hits);
    const oldest = hits[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  hits.push(now);
  buckets.set(key, hits);

  if (buckets.size > MAX_BUCKETS) {
    for (const [bucketKey, timestamps] of buckets) {
      const last = timestamps[timestamps.length - 1];
      if (last === undefined || last <= cutoff) {
        buckets.delete(bucketKey);
      }
      if (buckets.size <= MAX_BUCKETS / 2) break;
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetMcpRateLimits(): void {
  buckets.clear();
}
