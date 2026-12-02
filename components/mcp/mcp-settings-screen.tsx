"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { CheckIcon, CopyIcon, KeyRoundIcon, Loader2Icon, Trash2Icon } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface TokenRecord {
  id: string;
  label: string | null;
  scopes: string[];
  expiresAt: string;
  lastUsedAt: string | null;
  createdAt: string;
}

type ClientTab = "claude" | "cursor" | "vscode" | "opencode";

const CLIENT_TABS: { id: ClientTab; label: string }[] = [
  { id: "claude", label: "Claude Desktop" },
  { id: "cursor", label: "Cursor" },
  { id: "vscode", label: "VS Code" },
  { id: "opencode", label: "OpenCode" },
];

function buildSnippet(tab: ClientTab, endpoint: string, token: string): string {
  const bearer = token || "<YOUR_TOKEN>";
  if (tab === "vscode") {
    return JSON.stringify(
      {
        servers: {
          "dsa-tracker": {
            type: "http",
            url: endpoint,
            headers: { Authorization: `Bearer ${bearer}` },
          },
        },
      },
      null,
      2,
    );
  }
  if (tab === "opencode") {
    return JSON.stringify(
      {
        mcp: {
          servers: {
            dsa: { type: "remote", url: endpoint },
          },
        },
      },
      null,
      2,
    );
  }
  return JSON.stringify(
    {
      mcpServers: {
        "dsa-tracker": {
          url: endpoint,
          headers: { Authorization: `Bearer ${bearer}` },
        },
      },
    },
    null,
    2,
  );
}

function formatDay(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const subscribeToOrigin = () => () => undefined;
const getEndpointSnapshot = () => `${window.location.origin}/api/mcp`;
const getEndpointServerSnapshot = () => "";

async function fetchTokens(): Promise<TokenRecord[]> {
  const response = await fetch("/api/mcp/tokens", { cache: "no-store" });
  if (response.status === 401) return [];
  const data = (await response.json()) as { tokens?: TokenRecord[] };
  return data.tokens ?? [];
}

export function McpSettingsScreen() {
  const { isAuthenticated, user, openAuthModal } = useAuth();
  const endpoint = useSyncExternalStore(
    subscribeToOrigin,
    getEndpointSnapshot,
    getEndpointServerSnapshot,
  );
  const [tokens, setTokens] = useState<TokenRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newToken, setNewToken] = useState<string | null>(null);
  const [label, setLabel] = useState("Agent token");
  const [writeScope, setWriteScope] = useState(true);
  const [sandboxScope, setSandboxScope] = useState(false);
  const [expiresInDays, setExpiresInDays] = useState(90);
  const [tab, setTab] = useState<ClientTab>("claude");
  const [copied, setCopied] = useState<string | null>(null);

  const loadTokens = useCallback(async () => {
    try {
      setTokens(await fetchTokens());
      setError(null);
    } catch {
      setError("Could not load tokens.");
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    fetchTokens()
      .then((next) => {
        if (!cancelled) setTokens(next);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load tokens.");
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  async function refresh() {
    setLoading(true);
    try {
      await loadTokens();
    } finally {
      setLoading(false);
    }
  }

  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Clipboard is unavailable. Select the text and copy manually.");
    }
  }

  async function createToken() {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setCreating(true);
    setError(null);
    setNewToken(null);
    try {
      const scopes = ["dsa:read"];
      if (writeScope) scopes.push("dsa:write");
      if (sandboxScope) scopes.push("dsa:sandbox");

      const response = await fetch("/api/mcp/tokens", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          label: label.trim() || "Agent token",
          scopes,
          expiresInDays,
        }),
      });
      const data = (await response.json()) as { token?: string; error?: string };
      if (!response.ok || !data.token) {
        setError(data.error ?? "Could not create the token.");
        return;
      }
      setNewToken(data.token);
      await loadTokens();
    } catch {
      setError("Could not create the token.");
    } finally {
      setCreating(false);
    }
  }

  async function revokeToken(id: string) {
    setError(null);
    try {
      const response = await fetch(`/api/mcp/tokens/${id}`, { method: "DELETE" });
      if (!response.ok) {
        setError("Could not revoke that token.");
        return;
      }
      await loadTokens();
    } catch {
      setError("Could not revoke that token.");
    }
  }

  const snippet = buildSnippet(
    tab,
    endpoint || "https://your-domain.com/api/mcp",
    newToken ?? "",
  );

  return (
    <div className="pt-8 md:pt-12">
      <header className="border-b border-hairline pb-10">
        <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
          Settings / MCP
        </p>
        <h1 className="mt-3 font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] md:text-display">
          Agents<span className="text-phase-1">.</span>
        </h1>
        <p className="mt-4 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
          Connect Claude, Cursor, VS Code, or OpenCode to your DSA progress. One URL, one
          sign-in, and the agent reads and writes the same ledger you see here.
        </p>
      </header>

      <section className="grid gap-6 border-b border-hairline py-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            01 / Endpoint
          </p>
          <h2 className="mt-2 font-display text-title-sm font-semibold tracking-[-0.02em]">
            Remote MCP
          </h2>
        </div>
        <div className="flex flex-col gap-4">
          <p className="max-w-xl font-sans text-body text-ink-muted">
            Paste this URL into a client that supports remote MCP. The client opens a
            browser, you sign in, and the connection is scoped to your account.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <code className="min-w-0 flex-1 truncate rounded-sm border border-hairline bg-panel px-3 py-2 font-mono text-micro text-ink">
              {endpoint || "https://your-domain.com/api/mcp"}
            </code>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copy(endpoint, "endpoint")}
              disabled={!endpoint}
            >
              {copied === "endpoint" ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Copy
            </Button>
          </div>
          <p className="font-mono text-micro text-ink-subtle">
            Clients without OAuth support can use a personal token instead.
          </p>
        </div>
      </section>

      <section className="grid gap-6 border-b border-hairline py-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            02 / Clients
          </p>
          <h2 className="mt-2 font-display text-title-sm font-semibold tracking-[-0.02em]">
            Copy a config
          </h2>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap gap-1.5">
            {CLIENT_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "rounded-sm border px-2.5 py-1 font-mono text-micro tracking-[0.06em] uppercase transition-colors",
                  tab === item.id
                    ? "border-ink bg-ink text-canvas"
                    : "border-hairline bg-panel text-ink-muted hover:text-ink",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <pre
            tabIndex={0}
            className="max-h-80 overflow-auto rounded-sm border border-hairline bg-panel p-4 font-mono text-micro leading-relaxed text-ink-muted focus-visible:ring-1 focus-visible:ring-ink focus-visible:outline-none"
          >
            {snippet}
          </pre>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copy(snippet, "snippet")}
            >
              {copied === "snippet" ? (
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
              ) : (
                <CopyIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Copy config
            </Button>
            <span className="font-mono text-micro text-ink-subtle">
              Replace {"<YOUR_TOKEN>"} with a token from section 03.
            </span>
          </div>
        </div>
      </section>

      <section className="grid gap-6 py-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            03 / Tokens
          </p>
          <h2 className="mt-2 font-display text-title-sm font-semibold tracking-[-0.02em]">
            Personal access
          </h2>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {!isAuthenticated ? (
            <div className="flex flex-col items-start gap-3 rounded-sm border border-hairline bg-panel p-5">
              <p className="font-sans text-body text-ink-muted">
                Sign in to create a token. Tokens are tied to your account and can be
                revoked at any time.
              </p>
              <Button type="button" size="sm" onClick={openAuthModal}>
                Sign in
              </Button>
            </div>
          ) : (
            <>
              <div className="grid gap-4 rounded-sm border border-hairline bg-panel p-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="mcp-token-label">Label</Label>
                  <Input
                    id="mcp-token-label"
                    value={label}
                    maxLength={80}
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder="Claude Desktop"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="mcp-token-expiry">Expires in</Label>
                  <Select
                    value={String(expiresInDays)}
                    onValueChange={(value) => {
                      if (value) setExpiresInDays(Number(value));
                    }}
                  >
                    <SelectTrigger id="mcp-token-expiry" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30 days</SelectItem>
                      <SelectItem value="90">90 days</SelectItem>
                      <SelectItem value="365">365 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2 sm:col-span-2">
                  <span className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                    Permissions
                  </span>
                  <label className="flex items-center gap-2 font-sans text-body text-ink-muted">
                    <input type="checkbox" checked disabled readOnly />
                    Read progress
                  </label>
                  <label className="flex items-center gap-2 font-sans text-body text-ink-muted">
                    <input
                      type="checkbox"
                      checked={writeScope}
                      onChange={(event) => setWriteScope(event.target.checked)}
                    />
                    Update problems and revisions
                  </label>
                  <label className="flex items-center gap-2 font-sans text-body text-ink-muted">
                    <input
                      type="checkbox"
                      checked={sandboxScope}
                      onChange={(event) => setSandboxScope(event.target.checked)}
                    />
                    Run code in a sandbox
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={creating}
                    onClick={() => void createToken()}
                  >
                    {creating ? (
                      <Loader2Icon
                        data-icon="inline-start"
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
                    )}
                    Create token
                  </Button>
                </div>
              </div>

              {newToken ? (
                <div className="flex flex-col gap-2 rounded-sm border border-phase-1/40 bg-phase-1/5 p-4">
                  <p className="font-mono text-micro tracking-[0.08em] text-ink uppercase">
                    Copy this token now — it is shown once.
                  </p>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <code className="min-w-0 flex-1 rounded-sm border border-hairline bg-canvas px-3 py-2 font-mono text-micro break-all text-ink">
                      {newToken}
                    </code>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void copy(newToken, "token")}
                    >
                      {copied === "token" ? (
                        <CheckIcon data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <CopyIcon data-icon="inline-start" aria-hidden="true" />
                      )}
                      Copy
                    </Button>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                    Active tokens
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void refresh()}
                    disabled={loading}
                  >
                    {loading ? (
                      <Loader2Icon
                        data-icon="inline-start"
                        className="animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                    Refresh
                  </Button>
                </div>
                {tokens.length === 0 ? (
                  <p className="font-sans text-body text-ink-muted">
                    No tokens yet. Create one to connect a client that does not support
                    OAuth.
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y divide-hairline rounded-sm border border-hairline">
                    {tokens.map((token) => (
                      <li
                        key={token.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-sans text-body text-ink">
                            {token.label ?? "Agent token"}
                          </p>
                          <p className="font-mono text-micro text-ink-subtle">
                            {token.scopes.join(" · ")} · expires{" "}
                            {formatDay(token.expiresAt)} · last used{" "}
                            {formatDay(token.lastUsedAt)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void revokeToken(token.id)}
                        >
                          <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                          Revoke
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {error ? (
            <p role="alert" className="font-mono text-micro text-phase-1">
              {error}
            </p>
          ) : null}

          <p className="max-w-xl font-sans text-body text-ink-muted">
            Signed in as{" "}
            <span className="font-mono text-micro text-ink">
              {user?.email ?? "your account"}
            </span>
            . Tokens are stored as one-way hashes; the raw value is never shown again.
          </p>
        </div>
      </section>
    </div>
  );
}
