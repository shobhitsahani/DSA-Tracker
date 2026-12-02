import { NextResponse } from "next/server";
import { z } from "zod";
import { sendMagicLinkEmail } from "@/lib/auth/mailer";
import { checkMagicLinkRateLimit, getClientIp } from "@/lib/auth/rate-limit";
import { createAuthTokenRecord } from "@/lib/auth/session";
import { normalizeEmail } from "@/lib/auth/tokens";

const requestLinkSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  next: z.string().optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  const email = normalizeEmail(parsed.data.email);
  const ip = getClientIp(request);
  const rate = checkMagicLinkRateLimit(email, ip);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many magic link requests. Please try again later." },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { "Retry-After": String(rate.retryAfterSeconds) }
          : undefined,
      },
    );
  }

  const { rawToken } = await createAuthTokenRecord({
    email,
    nextPath: parsed.data.next,
  });

  const baseUrl = (
    process.env.APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    new URL(request.url).origin
  ).replace(/\/+$/, "");

  const magicUrl = new URL("/welcome/back", baseUrl);
  magicUrl.hash = `token=${encodeURIComponent(rawToken)}`;
  const magicLinkUrl = magicUrl.toString();

  await sendMagicLinkEmail(email, magicLinkUrl);

  const bypassSmtp =
    process.env.NODE_ENV !== "production" && process.env.E2E_AUTH_BYPASS_SMTP === "1";
  const includeDevMagicLink =
    process.env.NODE_ENV !== "production" &&
    (bypassSmtp || !process.env.SMTP_USER?.trim());

  if (includeDevMagicLink) {
    return NextResponse.json({ ok: true, devMagicLink: magicLinkUrl });
  }

  return NextResponse.json({ ok: true });
}
