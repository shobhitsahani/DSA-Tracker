import type { Metadata } from "next";

import { AuthorizeConsent } from "@/components/mcp/authorize-consent";
import { getSession } from "@/lib/auth/session";
import { isValidCodeChallenge } from "@/lib/mcp/oauth";
import { normalizeRequestedScopes } from "@/lib/mcp/scopes";
import { findMcpClient } from "@/lib/mcp/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Authorize MCP client",
  description: "Approve an MCP client to access your DSA Tracker progress.",
};

type SearchParams = Record<string, string | string[] | undefined>;

function readParam(params: SearchParams, key: string): string {
  const value = params[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function ErrorCard({ message }: { message: string }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6 py-16">
      <div className="rounded-sm border border-hairline bg-panel p-8">
        <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
          Authorization error
        </p>
        <h1 className="mt-3 font-display text-title-sm font-semibold tracking-[-0.02em]">
          This request cannot be approved.
        </h1>
        <p className="mt-3 font-sans text-body text-ink-muted">{message}</p>
      </div>
    </main>
  );
}

export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;

  if (readParam(params, "response_type") !== "code") {
    return <ErrorCard message="Only the authorization code flow is supported." />;
  }

  const clientId = readParam(params, "client_id");
  const redirectUri = readParam(params, "redirect_uri");
  const codeChallenge = readParam(params, "code_challenge");
  const state = readParam(params, "state") || null;
  const resource = readParam(params, "resource") || null;

  if (!clientId || !redirectUri) {
    return (
      <ErrorCard message="The authorization request is missing client_id or redirect_uri." />
    );
  }

  if (readParam(params, "code_challenge_method") !== "S256") {
    return <ErrorCard message="PKCE with code_challenge_method=S256 is required." />;
  }

  if (!isValidCodeChallenge(codeChallenge)) {
    return <ErrorCard message="The PKCE code_challenge is missing or malformed." />;
  }

  let client;
  try {
    client = await findMcpClient(clientId);
  } catch {
    return <ErrorCard message="The authorization server database is unavailable." />;
  }

  if (!client) {
    return <ErrorCard message="Unknown client. Register the client and try again." />;
  }

  if (!client.redirectUris.includes(redirectUri)) {
    return <ErrorCard message="The redirect URI is not registered for this client." />;
  }

  const requested = readParam(params, "scope");
  const scopes = normalizeRequestedScopes(requested ? requested.split(" ") : undefined);

  const session = await getSession();

  return (
    <AuthorizeConsent
      clientName={client.name}
      clientId={client.id}
      redirectUri={redirectUri}
      codeChallenge={codeChallenge}
      scopes={scopes}
      state={state}
      resource={resource}
      email={session?.email ?? null}
    />
  );
}
