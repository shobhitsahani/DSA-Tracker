const NO_STORE = {
  "cache-control": "no-store",
  pragma: "no-cache",
} as const;

/** Resolves the public origin, honoring reverse-proxy headers and MCP_PUBLIC_ORIGIN. */
export function resolveOrigin(request: Request): string {
  const configured = process.env.MCP_PUBLIC_ORIGIN?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const url = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const protocol = forwardedProto || url.protocol.replace(":", "");
  const host = forwardedHost || request.headers.get("host") || url.host;
  return `${protocol}://${host}`;
}

export function jsonResponse(
  body: unknown,
  init?: { status?: number; headers?: Record<string, string> },
): Response {
  return new Response(JSON.stringify(body), {
    status: init?.status ?? 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "x-content-type-options": "nosniff",
      ...NO_STORE,
      ...init?.headers,
    },
  });
}

export function mcpUnauthorized(request: Request, message = "Unauthorized"): Response {
  const origin = resolveOrigin(request);
  return jsonResponse(
    { jsonrpc: "2.0", error: { code: -32001, message }, id: null },
    {
      status: 401,
      headers: {
        "www-authenticate": `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`,
      },
    },
  );
}

export function databaseUnavailable(): Response {
  return jsonResponse(
    {
      error: "database_unavailable",
      error_description:
        "The hosted MCP server requires DATABASE_URL. Configure it on the server and retry.",
    },
    { status: 503 },
  );
}

export function methodNotAllowed(allowed: string): Response {
  return new Response("Method Not Allowed", {
    status: 405,
    headers: { allow: allowed, ...NO_STORE },
  });
}

export function noStoreHeaders(extra?: Record<string, string>): Record<string, string> {
  return { ...NO_STORE, ...extra };
}
