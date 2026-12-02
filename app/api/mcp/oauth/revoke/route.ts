import { isDatabaseConfigured } from "@/db";
import { databaseUnavailable, noStoreHeaders } from "@/lib/mcp/http";
import { revokeMcpTokenById } from "@/lib/mcp/store";
import { hashMcpToken } from "@/lib/mcp/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** RFC 7009 token revocation. Always returns 200, even for unknown tokens. */
export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const form = await request.formData().catch(() => null);
  const raw =
    form && typeof form.get("token") === "string" ? String(form.get("token")) : "";

  if (raw) {
    try {
      await revokeMcpTokenById(hashMcpToken(raw));
    } catch {
      // Revocation is best effort; never leak token validity.
    }
  }

  return new Response(null, { status: 200, headers: noStoreHeaders() });
}
