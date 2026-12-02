# ADR 0008 — Dual-Transport MCP Server, OAuth 2.1, PATs, and Service Decoupling

- **Status:** Accepted
- **Date:** 2026-12-02
- **Branch:** `docs/readme-overhaul`
- **Note on numbering:** Existing ADRs in `docs/adr/` begin at `0002` (`0002-multi-track.md` through `0007-missing-theme-rca.md`); this record continues sequentially at `0008`.

## Context

DSA-Tracker needed to expose its DSA curriculum, problem attempts, spaced-repetition reviews, daily activity, and mock interview workflows to external AI clients (Claude Desktop, Cursor, VS Code, web/mobile MCP clients) over both:

1. **Local stdio** (`mcp/dsa-server.ts` / `npm run mcp`) for local developer workflows without a running Next.js server.
2. **Hosted Streamable HTTP** (`app/api/mcp/route.ts` at `/api/mcp`) for remote MCP clients that authenticate per user without browser cookies.

Sharing tool implementations across both transports required:

- Decoupling core DSA persistence and domain logic from Next.js request/cookie/headers APIs (`next/headers`, `NextRequest`, `NextResponse`).
- Providing standards-compliant authentication for remote MCP clients (OAuth 2.1 with PKCE and dynamic client registration) alongside Personal Access Tokens (PATs) for scripts and clients that prefer static bearer credentials.
- Enforcing per-token scopes and rate limits on hosted requests without duplicating tool definitions.

## Decision

### 1. Next-free domain service layer (`lib/dsa/service.ts`)

- All DSA read/write operations (snapshots, problem attempts, lesson progress, spaced-repetition reviews, study goals, mock interviews, backups) live in `lib/dsa/service.ts` and its pure helpers (`lib/dsa/progress.ts`, `lib/dsa/revision.ts`, `lib/dsa/mock-interview.ts`, `lib/dsa/local-store.ts`).
- `lib/dsa/service.ts` accepts an explicit `ownerId` string and never imports `next/*` modules.
- Both Next.js API routes and MCP tool handlers (`mcp/tools-core.ts`, `mcp/tools-revision-analytics.ts`, `mcp/tools-workflow.ts`) call the same service functions.

### 2. Shared MCP server factory (`mcp/dsa-server.ts`)

- `createDSAMcpServer(opts)` registers all tools, resources (`mcp/resources.ts`), and prompts (`mcp/prompts.ts`) on an `McpServer` instance.
- **Stdio mode:** `mcp/dsa-server.ts` connects `StdioServerTransport`, redirects `console` output to `stderr` (`redirectConsoleToStderr`), and resolves `ownerId` from `DSA_OWNER_ID` via `bootstrapMCPRuntime`.
- **Hosted mode:** `app/api/mcp/route.ts` uses `WebStandardStreamableHTTPServerTransport` (stateless JSON responses per request) and passes the authenticated `userId`, `scopes`, and `clientId` into `createDSAMcpServer`.
- When `scopes` are supplied, `applyHostedGuards` wraps `server.registerTool` to enforce `requiredScopeForTool(name)` and record audit entries (`recordMcpAudit`).

### 3. Hosted authentication: OAuth 2.1 + Personal Access Tokens

- `app/api/mcp/oauth/` implements OAuth 2.1 endpoints:
  - `authorization-server` & `protected-resource` metadata discovery
  - `register` (dynamic client registration)
  - `authorize` (consent & PKCE authorization code issuance)
  - `token` (code exchange and refresh)
  - `revoke` (token revocation)
- `app/api/mcp/tokens/` (`route.ts` and `[id]`) manages user-created Personal Access Tokens (PATs) for direct `Authorization: Bearer <token>` usage.
- `lib/mcp/auth.ts` (`authenticateMcpRequest`) extracts the bearer token, hashes it with SHA-256 (`hashMcpToken`), and validates token kind (`access`), revocation, and expiration against PostgreSQL (`findMcpToken`). Raw tokens are never stored.
- `app/api/mcp/route.ts` enforces per-token rate limiting via `checkMcpRateLimit`.

## Consequences

- **Positive:** Single source of truth for DSA domain logic and MCP tools across stdio and hosted HTTP; zero Next.js coupling in `lib/dsa/service.ts` and `mcp/*`; safe multi-tenant hosted access via SHA-256-hashed scoped tokens and audit logging.
- **Trade-offs:** Hosted `/api/mcp` runs statelessly (`sessionIdGenerator: undefined`, `enableJsonResponse: true`) to fit serverless Node.js route handlers, which avoids sticky sessions at the cost of per-request server/transport setup.
