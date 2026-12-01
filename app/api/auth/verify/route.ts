import { NextResponse } from "next/server";
import { z } from "zod";
import { checkVerifyRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import {
  buildSessionCookieOptions,
  claimAuthTokenWithStatus,
  createSessionForUser,
  SESSION_COOKIE_NAME,
  upsertUserByEmail,
} from "@/lib/auth/session";
import { isValidTokenFormat, sanitizeNextPath } from "@/lib/auth/tokens";

const verifySchema = z.object({
  token: z.string().trim().min(1, "Missing verification token"),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkVerifyRateLimit(ip);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "RATE_LIMITED",
          message:
            "Too many verification attempts. Please wait a few minutes and try again.",
        },
      },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { "Retry-After": String(rate.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_REQUEST",
          message: "Invalid verification request.",
        },
      },
      { status: 400 },
    );
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success || !isValidTokenFormat(parsed.data.token)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_TOKEN",
          message: "This sign-in link is invalid.",
        },
      },
      { status: 400 },
    );
  }

  const outcome = await claimAuthTokenWithStatus(parsed.data.token);
  if (outcome.status === "expired") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "EXPIRED_TOKEN",
          message: "Your sign-in link has expired.",
        },
      },
      { status: 400 },
    );
  }

  if (outcome.status === "invalid") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_TOKEN",
          message: "This sign-in link is invalid.",
        },
      },
      { status: 400 },
    );
  }

  const user = await upsertUserByEmail(outcome.email);
  const session = await createSessionForUser(user.id);
  const redirectTo = sanitizeNextPath(outcome.nextPath);

  const response = NextResponse.json(
    {
      success: true,
      redirectTo,
    },
    { status: 200 },
  );

  response.cookies.set(
    SESSION_COOKIE_NAME,
    session.rawToken,
    buildSessionCookieOptions(session.expiresAt),
  );

  return response;
}

/**
 * Legacy GET endpoint is intentionally disabled to prevent GET-based token redemption
 * (email link scanners/prefetchers, referer leakage, server access logs).
 * Redirects safely to /welcome/back without redeeming any token.
 */
export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const baseOrigin = (
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    reqUrl.origin
  ).replace(/\/+$/, "");
  return NextResponse.redirect(new URL("/welcome/back", baseOrigin), { status: 302 });
}
