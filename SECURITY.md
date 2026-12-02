# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in DSA-Tracker, please report it privately rather than opening a public GitHub issue.

- Contact the maintainer directly via GitHub private vulnerability reporting (or email if listed on the repository owner's profile).
- Include steps to reproduce, affected endpoints or files, and potential impact.
- Allow reasonable time for triage and a fix before public disclosure.

## Security Architecture & Invariants

### Token Storage & Hashing

- Hosted MCP bearer tokens (OAuth 2.1 access/refresh tokens and Personal Access Tokens) are **never** stored in plaintext.
- Raw tokens are returned once at creation/exchange time and hashed with **SHA-256** (`hashMcpToken` in `lib/mcp/tokens.ts`) before persistence or lookup (`lib/mcp/auth.ts`).
- Expired or revoked tokens are rejected on every request to `/api/mcp`.

### Server-Only Secrets

The following environment variables are strictly server-only and must never be exposed to client bundles, `NEXT_PUBLIC_*` variables, logs, or committed files:

- `E2B_API_KEY`: Sandbox execution credential for E2B code-interpreter runs.
- `DATABASE_URL`: PostgreSQL connection string used by Drizzle ORM (`db/`).
- `AUTH_SECRET`: Session signing/encryption secret for authentication.

### Safe Development Practices

- Keep `.env.local` and any credential files untracked (`.gitignore`).
- Enforce `owner_id` / authenticated `userId` scoping on every server-side read and write.
