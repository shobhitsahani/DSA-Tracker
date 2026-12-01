import { isDatabaseConfigured } from "@/db";
import { getSession } from "@/lib/auth/session";
import { databaseUnavailable, jsonResponse } from "@/lib/mcp/http";
import { revokeUserMcpToken } from "@/lib/mcp/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  if (!isDatabaseConfigured()) return databaseUnavailable();

  const session = await getSession();
  if (!session) {
    return jsonResponse({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!/^[a-f0-9]{64}$/i.test(id)) {
    return jsonResponse({ error: "invalid_token_id" }, { status: 400 });
  }

  const revoked = await revokeUserMcpToken(session.userId, id);
  if (!revoked) {
    return jsonResponse({ error: "not_found" }, { status: 404 });
  }

  return jsonResponse({ ok: true });
}
