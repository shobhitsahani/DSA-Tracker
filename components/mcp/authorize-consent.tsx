"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, ShieldCheckIcon } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";

const SCOPE_LABELS: Record<string, string> = {
  "dsa:read": "Read your DSA progress",
  "dsa:write": "Update problems, revisions, and lessons",
  "dsa:sandbox": "Run code in a sandbox",
};

export interface AuthorizeConsentProps {
  clientName: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scopes: string[];
  state: string | null;
  resource: string | null;
  email: string | null;
}

export function AuthorizeConsent(props: AuthorizeConsentProps) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const router = useRouter();
  const [submitting, setSubmitting] = useState<"allow" | "deny" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated && !props.email) router.refresh();
  }, [isAuthenticated, props.email, router]);

  async function submit(decision: "allow" | "deny") {
    setSubmitting(decision);
    setError(null);
    try {
      const response = await fetch("/api/mcp/oauth/authorize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clientId: props.clientId,
          redirectUri: props.redirectUri,
          codeChallenge: props.codeChallenge,
          scopes: props.scopes,
          state: props.state,
          resource: props.resource,
          decision,
        }),
      });
      const data = (await response.json()) as { redirectTo?: string; error?: string };
      if (!response.ok || !data.redirectTo) {
        setError(data.error ?? "Could not complete the authorization.");
        return;
      }
      window.location.assign(data.redirectTo);
    } catch {
      setError("Could not reach the authorization server.");
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6 py-16">
      <div className="rounded-sm border border-hairline bg-panel p-8">
        <div className="flex items-center gap-2 font-mono text-micro tracking-[0.16em] text-ink-subtle uppercase">
          <ShieldCheckIcon className="size-4" aria-hidden="true" />
          Authorization request
        </div>

        <h1 className="mt-4 font-display text-title-sm leading-tight font-semibold tracking-[-0.02em]">
          {props.clientName} wants to access your account
        </h1>

        {props.email ? (
          <p className="mt-2 font-mono text-micro text-ink-subtle">
            Signed in as {props.email}
          </p>
        ) : (
          <p className="mt-2 font-sans text-body text-ink-muted">
            Sign in to review this request. The client will only receive the permissions
            you approve below.
          </p>
        )}

        <ul className="mt-6 flex flex-col gap-2 border-y border-hairline py-4">
          {props.scopes.map((scope) => (
            <li
              key={scope}
              className="flex items-start gap-2 font-sans text-body text-ink-muted"
            >
              <span
                aria-hidden="true"
                className="mt-2 size-1.5 shrink-0 rounded-full bg-phase-1"
              />
              {SCOPE_LABELS[scope] ?? scope}
            </li>
          ))}
        </ul>

        {error ? (
          <p role="alert" className="mt-4 font-mono text-micro text-phase-1">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-2">
          {props.email ? (
            <>
              <Button
                type="button"
                size="sm"
                disabled={submitting !== null}
                onClick={() => void submit("allow")}
              >
                {submitting === "allow" ? (
                  <Loader2Icon
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Allow
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting !== null}
                onClick={() => void submit("deny")}
              >
                {submitting === "deny" ? (
                  <Loader2Icon
                    data-icon="inline-start"
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : null}
                Deny
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" onClick={openAuthModal}>
              Sign in to continue
            </Button>
          )}
        </div>

        <p className="mt-6 font-mono text-micro leading-relaxed text-ink-subtle">
          Requested by {props.clientName}. You can revoke access at any time from Settings
          → MCP &amp; Agents.
        </p>
      </div>
    </main>
  );
}
