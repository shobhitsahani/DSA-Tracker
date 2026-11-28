import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  claimAuthTokenRecord,
  createSessionForUser,
  SESSION_COOKIE_NAME,
  upsertUserByEmail,
} from "@/lib/auth/session";
import { sanitizeNextPath } from "@/lib/auth/tokens";

function buildErrorRedirect(origin: string, nextParam: string | null): URL {
  const safeNext = sanitizeNextPath(nextParam);
  const url = new URL(safeNext, origin);
  url.searchParams.set("authError", "invalid_or_expired");
  return url;
}

export async function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const baseOrigin = (process.env.NEXT_PUBLIC_APP_URL?.trim() || reqUrl.origin).replace(
    /\/+$/,
    "",
  );
  const rawToken = reqUrl.searchParams.get("token")?.trim();
  const nextParam = reqUrl.searchParams.get("next");

  if (!rawToken) {
    return NextResponse.redirect(buildErrorRedirect(baseOrigin, nextParam), {
      status: 302,
    });
  }

  const claimed = await claimAuthTokenRecord(rawToken);
  if (!claimed) {
    return NextResponse.redirect(buildErrorRedirect(baseOrigin, nextParam), {
      status: 302,
    });
  }

  const user = await upsertUserByEmail(claimed.email);
  const session = await createSessionForUser(user.id);
  const destination = new URL(sanitizeNextPath(claimed.nextPath), baseOrigin);

  const response = NextResponse.redirect(destination, { status: 302 });
  response.cookies.set(
    SESSION_COOKIE_NAME,
    session.rawToken,
    buildSessionCookieOptions(session.expiresAt),
  );
  return response;
}
