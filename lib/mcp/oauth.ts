import crypto from "node:crypto";

/** SHA-256 digest encoded as base64url, used for PKCE S256. */
export function sha256Base64Url(value: string): string {
  return crypto.createHash("sha256").update(value).digest("base64url");
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

/** Verifies an RFC 7636 S256 code challenge against a verifier. */
export function verifyPkceChallenge(verifier: string, challenge: string): boolean {
  if (verifier.length < 43 || verifier.length > 128) return false;
  if (!/^[A-Za-z0-9._~-]+$/.test(verifier)) return false;
  return timingSafeEqualString(sha256Base64Url(verifier), challenge);
}

export function isValidCodeChallenge(value: string): boolean {
  return /^[A-Za-z0-9_-]{43,128}$/.test(value);
}

/**
 * Redirect URIs must be absolute, fragment-free, and HTTPS unless they point at
 * a loopback host (native and CLI clients use http://localhost callbacks).
 */
export function isValidRedirectUri(value: string): boolean {
  if (value.length === 0 || value.length > 2000) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash) return false;
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.protocol === "http:") {
    const host = url.hostname;
    const loopback =
      host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
    if (!loopback) return false;
  }
  return true;
}

export function isLoopbackRedirect(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "::1" ||
      url.hostname === "[::1]"
    );
  } catch {
    return false;
  }
}

/** Appends query parameters to a redirect URI without dropping existing ones. */
export function buildRedirectUrl(
  redirectUri: string,
  params: Record<string, string | undefined>,
): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  return url.toString();
}
