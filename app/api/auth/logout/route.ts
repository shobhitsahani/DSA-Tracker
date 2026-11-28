import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  buildClearSessionCookieOptions,
  deleteSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    await deleteSessionByRawToken(rawToken);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", buildClearSessionCookieOptions());
  return response;
}
