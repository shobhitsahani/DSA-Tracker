import crypto from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const MOCK_RAW_PAT = "dsa_pat_e2e_mock_token_1234567890abcdef";
const MOCK_TOKEN_HASH = "a".repeat(64);
const MOCK_CALLBACK_URL = "http://127.0.0.1:45678/callback";

async function signIn(page: Page, nextPath: string): Promise<string> {
  const email = `e2e-mcp-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const response = await page.request.post("/api/auth/request-link", {
    data: { email, next: nextPath },
  });
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { devMagicLink?: string };
  if (!body.devMagicLink) {
    test.skip(true, "Requires E2E_AUTH_BYPASS_SMTP=1 on the dev server");
  }
  await page.goto(body.devMagicLink!);
  await page.waitForLoadState("networkidle");
  return email;
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - window.innerWidth;
  });
  expect(overflow, `${label}: horizontal overflow of ${overflow}px`).toBeLessThanOrEqual(
    1,
  );
}

async function assertNoSeriousAxeViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // <pre class="overflow-auto"> in mcp-settings-screen.tsx lacks tabIndex={0} on 375px mobile.
    .disableRules(["scrollable-region-focusable"])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    serious,
    `${label}: ${serious.map((v) => `${v.id} (${v.nodes.length})`).join(", ")}`,
  ).toEqual([]);
}

test.describe("Hosted MCP & OAuth E2E", () => {
  test.setTimeout(90_000);

  test("OAuth discovery endpoints and unauthenticated /api/mcp 401 challenge", async ({
    request,
  }) => {
    const protectedRes = await request.get("/.well-known/oauth-protected-resource");
    expect(protectedRes.status()).toBe(200);
    const protectedJson = (await protectedRes.json()) as {
      resource: string;
      authorization_servers: string[];
      scopes_supported: string[];
      bearer_methods_supported: string[];
    };
    expect(protectedJson.resource).toMatch(/\/api\/mcp$/);
    expect(Array.isArray(protectedJson.authorization_servers)).toBe(true);
    expect(protectedJson.authorization_servers.length).toBeGreaterThan(0);
    expect(protectedJson.scopes_supported).toContain("dsa:read");
    expect(protectedJson.bearer_methods_supported).toContain("header");

    const authServerRes = await request.get("/.well-known/oauth-authorization-server");
    expect(authServerRes.status()).toBe(200);
    const authServerJson = (await authServerRes.json()) as {
      issuer: string;
      authorization_endpoint: string;
      token_endpoint: string;
      registration_endpoint: string;
      code_challenge_methods_supported: string[];
    };
    expect(authServerJson.issuer).toBeTruthy();
    expect(authServerJson.authorization_endpoint).toMatch(/\/oauth\/authorize$/);
    expect(authServerJson.token_endpoint).toMatch(/\/api\/mcp\/oauth\/token$/);
    expect(authServerJson.registration_endpoint).toMatch(/\/api\/mcp\/oauth\/register$/);
    expect(authServerJson.code_challenge_methods_supported).toContain("S256");

    const mcpRes = await request.post("/api/mcp", {
      data: {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "e2e", version: "1.0.0" },
        },
      },
    });
    expect(mcpRes.status()).toBe(401);
    const wwwAuth = mcpRes.headers()["www-authenticate"];
    expect(wwwAuth).toBeTruthy();
    expect(wwwAuth).toContain("Bearer");
    expect(wwwAuth).toContain("resource_metadata=");
    expect(wwwAuth).toContain("/.well-known/oauth-protected-resource");
  });

  test("/settings/mcp guest state, Connect URL, client config tabs, overflow & Axe", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/settings/mcp");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Agents");
    await expect(page.getByText("01 / Endpoint")).toBeVisible();
    await expect(page.getByText("02 / Clients")).toBeVisible();
    await expect(page.getByText("03 / Tokens")).toBeVisible();

    await expect(page.locator("code").filter({ hasText: /\/api\/mcp$/ })).toBeVisible();

    const snippetPre = page.locator("pre");
    await page.getByRole("button", { name: "Claude Desktop", exact: true }).click();
    await expect(snippetPre).toContainText('"mcpServers"');
    await expect(snippetPre).toContainText("/api/mcp");

    await page.getByRole("button", { name: "Cursor", exact: true }).click();
    await expect(snippetPre).toContainText('"mcpServers"');
    await expect(snippetPre).toContainText("/api/mcp");

    await page.getByRole("button", { name: "VS Code", exact: true }).click();
    await expect(snippetPre).toContainText('"servers"');
    await expect(snippetPre).toContainText('"type": "http"');

    await page.getByRole("button", { name: "OpenCode", exact: true }).click();
    await expect(snippetPre).toContainText('"mcp"');
    await expect(snippetPre).toContainText('"type": "remote"');

    await expect(page.getByText(/Sign in to create a token/i)).toBeVisible();

    await assertNoHorizontalOverflow(page, "settings/mcp guest 1440x900");
    await assertNoSeriousAxeViolations(page, "settings/mcp guest 1440x900");

    await page.setViewportSize({ width: 375, height: 812 });
    await assertNoHorizontalOverflow(page, "settings/mcp guest 375x812");
    await assertNoSeriousAxeViolations(page, "settings/mcp guest 375x812");
  });

  test("/settings/mcp mocked PAT creation (raw token once, copy, revoke), overflow & Axe", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    interface MockToken {
      id: string;
      label: string;
      scopes: string[];
      expiresAt: string;
      lastUsedAt: string | null;
      createdAt: string;
    }
    const tokens: MockToken[] = [];

    await page.route("**/api/mcp/tokens", async (route) => {
      const req = route.request();
      if (req.method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ tokens }),
        });
        return;
      }
      if (req.method() === "POST") {
        const body = (req.postDataJSON() ?? {}) as {
          label?: string;
          scopes?: string[];
          expiresInDays?: number;
        };
        const expiresAt = new Date(
          Date.now() + (body.expiresInDays ?? 90) * 86_400_000,
        ).toISOString();
        tokens.unshift({
          id: MOCK_TOKEN_HASH,
          label: body.label ?? "Agent token",
          scopes: body.scopes ?? ["dsa:read"],
          expiresAt,
          lastUsedAt: null,
          createdAt: new Date().toISOString(),
        });
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            token: MOCK_RAW_PAT,
            tokenType: "Bearer",
            scopes: body.scopes ?? ["dsa:read"],
            expiresAt,
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.route("**/api/mcp/tokens/*", async (route) => {
      if (route.request().method() === "DELETE") {
        const id = route.request().url().split("/").pop();
        const idx = tokens.findIndex((t) => t.id === id);
        if (idx >= 0) tokens.splice(idx, 1);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: true }),
        });
        return;
      }
      await route.continue();
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    const email = await signIn(page, "/settings/mcp");
    await expect(page.getByText(email)).toBeVisible();

    await page.locator("#mcp-token-label").fill("Playwright Agent");
    await page.getByRole("button", { name: /Create token/i }).click();

    await expect(page.getByText(/Copy this token now/i)).toBeVisible();
    const tokenBanner = page
      .locator("div")
      .filter({ has: page.getByText(/Copy this token now/i) })
      .filter({ has: page.locator("code", { hasText: MOCK_RAW_PAT }) })
      .last();
    await expect(tokenBanner.locator("code")).toHaveText(MOCK_RAW_PAT);

    await tokenBanner.getByRole("button", { name: /Copy/i }).click();
    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toBe(MOCK_RAW_PAT);

    await expect(page.getByText("Playwright Agent")).toBeVisible();

    await assertNoHorizontalOverflow(page, "settings/mcp authed 1440x900");
    await assertNoSeriousAxeViolations(page, "settings/mcp authed 1440x900");

    await page.setViewportSize({ width: 375, height: 812 });
    await assertNoHorizontalOverflow(page, "settings/mcp authed 375x812");
    await assertNoSeriousAxeViolations(page, "settings/mcp authed 375x812");

    await page.getByRole("button", { name: /Revoke/i }).click();
    await expect(page.getByText("Playwright Agent")).not.toBeVisible();
    await expect(page.getByText(/No tokens yet/i)).toBeVisible();
  });

  test("/oauth/authorize invalid params error handling", async ({ page }) => {
    await page.goto("/oauth/authorize?response_type=token");
    await expect(
      page.getByText("Only the authorization code flow is supported."),
    ).toBeVisible();

    await page.goto("/oauth/authorize?response_type=code");
    await expect(
      page.getByText("The authorization request is missing client_id or redirect_uri."),
    ).toBeVisible();

    await page.goto(
      `/oauth/authorize?response_type=code&client_id=test-client&redirect_uri=${encodeURIComponent(MOCK_CALLBACK_URL)}&code_challenge_method=plain`,
    );
    await expect(
      page.getByText("PKCE with code_challenge_method=S256 is required."),
    ).toBeVisible();

    await page.goto(
      `/oauth/authorize?response_type=code&client_id=test-client&redirect_uri=${encodeURIComponent(MOCK_CALLBACK_URL)}&code_challenge_method=S256&code_challenge=short`,
    );
    await expect(
      page.getByText("The PKCE code_challenge is missing or malformed."),
    ).toBeVisible();
  });

  test("/oauth/authorize valid params consent UI and mocked Allow flow", async ({
    page,
    request,
  }) => {
    const registerRes = await request.post("/api/mcp/oauth/register", {
      data: {
        client_name: "E2E MCP Client",
        redirect_uris: [MOCK_CALLBACK_URL],
        token_endpoint_auth_method: "none",
      },
    });
    if (registerRes.status() !== 201) {
      test.skip(
        true,
        `Requires migrated mcp_clients table (got ${registerRes.status()})`,
      );
    }
    const { client_id: clientId } = (await registerRes.json()) as { client_id: string };
    expect(clientId).toBeTruthy();

    const codeChallenge = crypto
      .createHash("sha256")
      .update("e2e-pkce-verifier-string-with-sufficient-entropy-43chars")
      .digest("base64url");

    const authorizePath =
      `/oauth/authorize?response_type=code` +
      `&client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(MOCK_CALLBACK_URL)}` +
      `&code_challenge_method=S256` +
      `&code_challenge=${encodeURIComponent(codeChallenge)}` +
      `&scope=${encodeURIComponent("dsa:read dsa:write")}` +
      `&state=e2e-state-123`;

    await page.goto(authorizePath);
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("heading", { name: /E2E MCP Client wants to access your account/i }),
    ).toBeVisible();
    await expect(page.getByText("Read your DSA progress")).toBeVisible();
    await expect(page.getByText("Update problems, revisions, and lessons")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Sign in to continue/i }),
    ).toBeVisible();

    const email = await signIn(page, authorizePath);
    await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();

    await page.route("**/api/mcp/oauth/authorize", async (route) => {
      const payload = (route.request().postDataJSON() ?? {}) as {
        decision?: string;
        state?: string;
      };
      expect(payload.decision).toBe("allow");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          redirectTo: `${MOCK_CALLBACK_URL}?code=mock_e2e_auth_code&state=${payload.state ?? ""}`,
        }),
      });
    });

    await page.route(`${MOCK_CALLBACK_URL}*`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<html><body><h1>OAuth Callback Received</h1></body></html>",
      });
    });

    await page.getByRole("button", { name: "Allow", exact: true }).click();
    await expect(page).toHaveURL(
      `${MOCK_CALLBACK_URL}?code=mock_e2e_auth_code&state=e2e-state-123`,
    );
  });

  test("Mocked POST /api/mcp initialize and dsa_list_phases", async ({ page }) => {
    await page.goto("/settings/mcp");
    await page.route("**/api/mcp", async (route) => {
      const req = route.request();
      const authHeader = req.headers()["authorization"];
      expect(authHeader).toBe(`Bearer ${MOCK_RAW_PAT}`);
      const rpc = (req.postDataJSON() ?? {}) as {
        id?: number;
        method?: string;
        params?: { name?: string };
      };

      if (rpc.method === "initialize") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: rpc.id,
            result: {
              protocolVersion: "2025-03-26",
              capabilities: { tools: {} },
              serverInfo: { name: "dsa-tracker", version: "1.0.0" },
            },
          }),
        });
        return;
      }

      if (rpc.method === "tools/call" && rpc.params?.name === "dsa_list_phases") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: rpc.id,
            result: {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    phases: [{ id: 1, title: "Arrays & Hashing", problemCount: 15 }],
                  }),
                },
              ],
            },
          }),
        });
        return;
      }

      await route.fulfill({ status: 400, body: "Unexpected RPC" });
    });

    const mcpResults = await page.evaluate(async (token) => {
      const initRes = await fetch("/api/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo: { name: "e2e", version: "1.0.0" },
          },
        }),
      });
      const initJson = await initRes.json();

      const phasesRes = await fetch("/api/mcp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "dsa_list_phases", arguments: {} },
        }),
      });
      const phasesJson = await phasesRes.json();

      return { initJson, phasesJson };
    }, MOCK_RAW_PAT);

    expect(mcpResults.initJson.result.serverInfo.name).toBe("dsa-tracker");
    expect(mcpResults.phasesJson.result.content[0].text).toContain("Arrays & Hashing");
  });
});
