# System Architecture & Design Deep Dive

This document details the internal architecture, domain model, persistence layers, authentication, API surface, rendering pipeline, and MCP integration of **Roadmap Tracker** (covering the **Backend Engineer**, **AI Engineer**, and **DSA** tracks).

---

## Table of Contents

- [1. Architectural Overview](#1-architectural-overview)
- [2. Architectural Principles](#2-architectural-principles)
- [3. Component & Route Architecture](#3-component--route-architecture)
- [4. Multi-Track Curriculum & Cross-Topic Mirroring](#4-multi-track-curriculum--cross-topic-mirroring)
- [5. Data Architecture & Dual-Mode Persistence](#5-data-architecture--dual-mode-persistence)
  - [5.1 Content vs. User State Split](#51-content-vs-user-state-split)
  - [5.2 PostgreSQL Schema (23 Tables, 4 Enums)](#52-postgresql-schema-23-tables-4-enums)
  - [5.3 Local JSON Fallback & Cross-Process Locking](#53-local-json-fallback--cross-process-locking)
- [6. Next-Free DSA Service Layer (`lib/dsa/service.ts`)](#6-next-free-dsa-service-layer-libdsaservicets)
- [7. Magic-Link Authentication & Tenant Isolation](#7-magic-link-authentication--tenant-isolation)
- [8. API Surface (31 Route Handlers)](#8-api-surface-31-route-handlers)
- [9. State Management & Optimistic Synchronization](#9-state-management--optimistic-synchronization)
- [10. OKLCH Design Tokens & Guardrails](#10-oklch-design-tokens--guardrails)
- [11. 3D TrackWorld Rendering Engine](#11-3d-trackworld-rendering-engine)
- [12. E2B Sandboxed Code Execution](#12-e2b-sandboxed-code-execution)
- [13. Model Context Protocol (MCP) Integration](#13-model-context-protocol-mcp-integration)
- [14. Architecture Decision Records (ADRs)](#14-architecture-decision-records-adrs)

---

## 1. Architectural Overview

Roadmap Tracker is built with a **local-first, server-authoritative** architecture designed around immutable TypeScript curriculum definitions, dual-mode persistence (PostgreSQL 17 with automatic local JSON fallback), and shared domain services that run identically inside Next.js App Router handlers and standalone Node.js processes (such as the stdio MCP server).

```mermaid
flowchart TB
    subgraph Client["Client Browser (React 19 / Next.js 16)"]
        UI["UI Layer<br/>(Roadmap, Graph, Timeline, DSA Practice, Visualizers)"]
        ThreeCanvas["3D TrackWorld Canvas<br/>(Three.js / React Three Fiber)"]
        Zustand["Client Stores (Zustand)<br/>roadmap-store, dsa-store, three-store, ui-store"]
        ClientAPI["Client API Layer<br/>(lib/client-api.ts)"]

        UI --> Zustand
        ThreeCanvas --> Zustand
        UI --> ClientAPI
        ClientAPI -.->|Optimistic Update| Zustand
    end

    subgraph Server["Next.js App Router (Node.js Runtime)"]
        Proxy["proxy.ts<br/>Track header & cookie"]
        Routes["31 Route Handlers (app/api/*)<br/>Zod Validation & Auth"]
        RoadmapServer["Roadmap Engine<br/>(lib/roadmap-server.ts)"]
        DSAServer["DSA Server Wrapper<br/>(lib/dsa/server.ts)"]
        DSAService["Next-Free DSA Service<br/>(lib/dsa/service.ts)"]
        Sandbox["E2B Sandbox Runner<br/>(lib/dsa/sandbox-runner.ts)"]

        Proxy --> Routes
        Routes --> RoadmapServer
        Routes --> DSAServer
        DSAServer --> DSAService
        Routes --> Sandbox
    end

    subgraph MCP["MCP Clients (Stdio / Remote HTTP)"]
        StdioMCP["Stdio Server<br/>(mcp/dsa-server.ts)"]
        HostedMCP["Hosted MCP<br/>(POST /api/mcp + OAuth 2.1)"]
        StdioMCP --> DSAService
        HostedMCP --> DSAService
        StdioMCP --> Sandbox
        HostedMCP --> Sandbox
    end

    subgraph Persistence["Dual-Mode Persistence"]
        Postgres[("PostgreSQL 17<br/>Drizzle ORM (23 tables)")]
        LocalJSON[("Local JSON Store<br/>.data/users/&lt;ownerId&gt;.json<br/>+ .lock mutex")]
    end

    ClientAPI -->|REST JSON| Routes
    RoadmapServer --> Postgres
    RoadmapServer -.->|DB Unavailable Fallback| LocalJSON
    DSAService --> Postgres
    DSAService -.->|DB Unavailable / Unset| LocalJSON
    Sandbox -->|HTTPS| E2B["E2B Code Interpreter"]
```

---

## 2. Architectural Principles

1. **Curriculum as Typed Code**: Syllabi for all tracks live in typed TypeScript modules (`content/tracks/` and `content/dsa/`) and are seeded idempotently into PostgreSQL. Re-seeding updates titles, lessons, tips, and resources without overwriting user progress.
2. **Single Snapshot Source of Truth**: Both the roadmap views (`RoadmapSnapshot`) and the DSA workspace (`DSASnapshot`) hydrate from consolidated server snapshots.
3. **Instantaneous UI with Guaranteed Rollback**: Mutations update Zustand stores immediately (`0ms` perceived latency) and reconcile against the server response—or roll back cleanly with Sonner error notifications on failure.
4. **Dual-Mode Persistence**: Every domain store (`roadmap`, `dsa`, `auth`, `mcp`) supports PostgreSQL via Drizzle ORM when `DATABASE_URL` is configured, and falls back to atomic, file-locked JSON storage under `.data/` when Postgres is unconfigured or unavailable (`isDatabaseUnavailableError`).
5. **Next-Free Core Domain Logic**: `lib/dsa/service.ts`, `lib/dsa/local-store.ts`, and `lib/dsa/sandbox-runner.ts` have zero dependency on `next/*` or `"server-only"`, allowing the same code to power Next.js API routes and the standalone `mcp/dsa-server.ts` process.
6. **Zero Runtime Color Calculation**: All colors are defined in OKLCH (`lib/theme/tokens.ts`), compiled deterministically into `app/themes.css` and `app/icon.svg`, and enforced in CI via `scripts/check-theme-colors.mjs`.

---

## 3. Component & Route Architecture

`proxy.ts` (Next.js 16 middleware convention) inspects requests to set the `x-track-slug` header and `last_track` cookie (`maxAge: 1 year`).

```
app/
├── (product)/
│   ├── [track]/                   # Roadmap tracks (/backend, /ai-engineer, /dsa)
│   │   ├── page.tsx               # Main Roadmap (List / React Flow Graph views)
│   │   ├── log/page.tsx           # Field Log & 12-week activity heatmap
│   │   ├── timeline/page.tsx      # Timeline & start-date pacing projection
│   │   └── layout.tsx             # Track shell with TrackShellBoundary
│   ├── dsa/                       # Dedicated DSA Workbench
│   │   ├── page.tsx               # DSA Overview & phase progress
│   │   ├── learn/page.tsx         # 19 interactive phase lessons
│   │   ├── practice/page.tsx      # 180-problem practice workspace & visualizers
│   │   ├── revision/page.tsx      # SM-2 spaced repetition queue
│   │   ├── analytics/page.tsx     # Readiness score, 13 categories, 7 milestones
│   │   └── mock/page.tsx          # Timed mock interviews + E2B sandbox runner
│   ├── journey/page.tsx           # Unified cross-track journey overview
│   └── settings/
│       ├── page.tsx               # Themes, 3D preferences, data export/import/reset
│       └── mcp/page.tsx           # Personal Access Tokens (PATs) for hosted MCP
├── oauth/authorize/page.tsx       # OAuth 2.1 consent UI (PKCE S256)
├── welcome/back/page.tsx          # Magic-link verification landing
├── api/                           # 31 Zod-validated Route Handlers
├── layout.tsx                     # Root HTML shell, theme bootstrap, fonts
└── page.tsx                       # Landing page with 3D TrackWorld & Exploded Stack
```

---

## 4. Multi-Track Curriculum & Cross-Topic Mirroring

All three tracks are shipped and active:

| Track           | Slug          | Phases | Lessons | Topics | Subtopics | Problems | Resources                       | Est. Weeks |
| --------------- | ------------- | ------ | ------- | ------ | --------- | -------- | ------------------------------- | ---------- |
| **Backend**     | `backend`     | 4      | —       | 11     | 52        | —        | 45                              | 36         |
| **AI Engineer** | `ai-engineer` | 5      | —       | 28     | 98        | —        | 50                              | 28         |
| **DSA**         | `dsa`         | 19     | 19      | 39     | 100       | 180      | 72 topic + 53 phase (125 total) | 26         |

### Cross-Topic Prerequisite Mirroring

The **AI Engineer** track begins with foundational software engineering topics that overlap with the **Backend** track. Rather than duplicating user effort:

- AI topics set `linkedTopicId` referencing the corresponding `topics.id` in `backend`.
- `lib/roadmap-server.ts` evaluates progress on the linked Backend topic and propagates a **Mirrored Status** (`mirrored: true`).
- Users can override mirrored status manually ("I already know this"), persisted in `user_topic_state`.

---

## 5. Data Architecture & Dual-Mode Persistence

### 5.1 Content vs. User State Split

Immutable syllabus rows (`tracks`, `phases`, `topics`, `subtopics`, `resources`) are separated from mutable user state (`user_topic_state`, `user_subtopic_state`, `track_settings`, `activity`, and all `dsa_*` tables). Every user-state table is scoped by `owner_id` (or `user_id` for auth/MCP tables).

### 5.2 PostgreSQL Schema (23 Tables, 4 Enums)

Configured in `db/schema.ts` with Drizzle ORM (`db/index.ts`, `prepare: false` for PgBouncer/Neon serverless compatibility) and `drizzle.config.ts`.

**Enums (4)**:

- `topic_status`: `not_started | in_progress | done`
- `activity_kind`: `subtopic_checked | subtopic_unchecked | topic_completed | topic_reopened`
- `dsa_problem_status`: `unseen | attempted | solved_with_help | solved_clean | mastered`
- `dsa_revision_outcome`: `again | hard | good | easy`

**Tables (23)**:

| Group             | Tables                                                                                                                                                              | Purpose                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Content (5)**   | `tracks`, `phases`, `topics`, `subtopics`, `resources`                                                                                                              | Seeded curriculum definitions (`topics.status`/`notes` and `subtopics.done` retained as deprecated) |
| **Roadmap (5)**   | `user_topic_state`, `user_subtopic_state`, `track_settings`, `settings` (deprecated), `activity`                                                                    | Per-owner topic overrides, subtopic completion, start dates, and event log                          |
| **DSA (7)**       | `dsa_user_problem_progress`, `dsa_problem_attempts`, `dsa_revision_attempts`, `dsa_lesson_progress`, `dsa_daily_activity`, `dsa_study_goals`, `dsa_mock_interviews` | Problem progress/code snippets, attempts, SM-2 revisions, lesson sections, streaks, goals, mocks    |
| **Auth (3)**      | `users`, `sessions`, `auth_tokens`                                                                                                                                  | Email identities, 30-day session hashes, and single-use magic-link token hashes                     |
| **MCP OAuth (4)** | `mcp_clients`, `mcp_authorization_codes`, `mcp_tokens`, `mcp_audit_log`                                                                                             | Dynamic client registration, PKCE auth codes, hashed access/refresh/PAT tokens, tool audit log      |

```mermaid
erDiagram
    tracks ||--o{ phases : "contains"
    tracks ||--o{ track_settings : "configured by"
    phases ||--o{ topics : "contains"
    topics ||--o{ subtopics : "contains"
    topics ||--o{ resources : "references"
    topics ||--o| topics : "linked_topic_id"

    users ||--o{ sessions : "owns"
    users ||--o{ auth_tokens : "requests"
    users ||--o{ mcp_authorization_codes : "approves"
    users ||--o{ mcp_tokens : "issues"
    users ||--o{ mcp_audit_log : "records"
    mcp_clients ||--o{ mcp_authorization_codes : "requests"
    mcp_clients ||--o{ mcp_tokens : "holds"
```

> **Migration note**: `drizzle/meta/_journal.json` tracks 5 migrations (`0000_smooth_snowbird`, `0001_zippy_riptide`, `0002_ai_ts_only`, `0003_dark_ronan`, `0004_robust_mockingbird`). On disk, `drizzle/0003_dsa_tracker.sql` and `drizzle/0004_mock_sandbox.sql` also exist outside `_journal.json`; `vercel.json` runs `npx drizzle-kit push --force && npm run db:seed && npm run build`.

### 5.3 Local JSON Fallback & Cross-Process Locking

When `DATABASE_URL` is unset—or when a Postgres connection fails with `isDatabaseUnavailableError(error)`—persistence routes to local JSON files:

- **Store resolution** (`lib/dsa/local-store.ts`, `lib/user-local-store.ts`):
  1. `DSA_STORE_PATH` (if set and `DATABASE_URL` is unset): flat `DSASnapshot` JSON file (`local-override` mode).
  2. Per-owner sharded store: `.data/users/<safeOwnerId>.json` (defaulting to `.data/users/guest-local.json`), storing `roadmap`, `dsa`, and user metadata (`local-user` mode).
- **Atomic writes & cross-process mutex**:
  - Within one Node process, writes serialize through `enqueueForStorePath`.
  - Across separate processes (e.g., `next dev` + stdio `mcp/dsa-server.ts`), `lib/dsa/service.ts` acquires an exclusive `.lock` file (`O_CREAT | O_EXCL`) with stale-lock recovery, writes to a `.tmp-<pid>-<uuid>` file, renames atomically, and checks `expectedUpdatedAt` to prevent lost updates.

---

## 6. Next-Free DSA Service Layer (`lib/dsa/service.ts`)

`lib/dsa/service.ts` isolates all DSA read/write/mutation logic from Next.js:

- **Zero Next.js / `"server-only"` imports**: Plain Node.js throws if `"server-only"` is imported anywhere in the module graph. Keeping `lib/dsa/service.ts`, `lib/dsa/local-store.ts`, and `lib/dsa/sandbox-runner.ts` free of `"server-only"` allows direct import by `mcp/dsa-server.ts`.
- **Explicit `ownerId` resolution**: Every exported function (`getDSASnapshotForOwner`, `logDSAProblemAttempt`, `updateDSAProblemMeta`, `logDSARevisionAttempt`, `updateDSALessonProgress`, `updateDSAStudyGoals`, `createDSAMockInterview`, `completeDSAMockInterview`, `exportDSABackupForOwner`, `importDSABackup`, `resetDSAProgress`) accepts `ownerId?: string` and resolves `ownerId ?? process.env.DSA_OWNER_ID?.trim() || "guest-local"`.
- **Transactional Postgres locking**: On Postgres, read-modify-write mutations execute inside `db.transaction(...)` guarded by `pg_advisory_xact_lock` keyed on `ownerId`.
- **Thin Next.js wrapper (`lib/dsa/server.ts`)**: Marked `"server-only"`; resolves `ownerId` from `getSession()` / `requireOwnerId()` in `lib/auth/session.ts` and delegates to `lib/dsa/service.ts`.

---

## 7. Magic-Link Authentication & Tenant Isolation

Authentication is passwordless via email magic links (`lib/auth/*`):

1. **Request Link** (`POST /api/auth/request-link`): Rate-limited (`lib/auth/rate-limit.ts`). Generates a random token, stores its SHA-256 hash in `auth_tokens` (`MAGIC_LINK_TTL_MS = 10 minutes`), and emails the link via `nodemailer` (`SMTP_USER`, `SMTP_PASS`). In Playwright E2E runs (`E2E_AUTH_BYPASS_SMTP=1`), SMTP delivery is bypassed.
2. **Verify Token** (`GET /api/auth/verify`): Claims the single-use token, upserts the user in `users`, creates a session record in `sessions` (`SESSION_TTL_MS = 30 days`), and sets the `dsa_session` `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production).
3. **Owner Resolution (`lib/owner.ts`)**:
   - Unauthenticated visitors receive `GUEST_OWNER_ID = "guest-local"` for read-only/guest browsing.
   - Authenticated mutations call `requireOwnerId()` (throws `UnauthorizedError` `401` if no valid session).
   - Dual-mode auth (`lib/auth/local-store.ts`) mirrors `users`, `sessions`, and `auth_tokens` locally when Postgres is unavailable.

---

## 8. API Surface (31 Route Handlers)

All 31 handlers live under `app/api/` and validate payloads with Zod:

| Domain          | Count | Endpoints                                                                                                                                                                                                                                                                                                                                       |
| --------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Roadmap**     | 7     | `GET /api/roadmap`, `PATCH /api/subtopics/[subtopicId]`, `PATCH /api/topics/[topicId]`, `PATCH /api/settings`, `GET /api/export`, `POST /api/import`, `POST /api/reset`                                                                                                                                                                         |
| **Auth**        | 4     | `POST /api/auth/request-link`, `GET /api/auth/verify`, `GET /api/auth/session`, `POST /api/auth/logout`                                                                                                                                                                                                                                         |
| **DSA**         | 11    | `GET /api/dsa/snapshot`, `PATCH /api/dsa/settings`, `GET/PATCH /api/dsa/problems/[id]`, `POST /api/dsa/problems/[id]/attempt`, `PATCH /api/dsa/lessons/[id]`, `POST /api/dsa/revision`, `GET/POST/PATCH /api/dsa/mock-interview`, `POST /api/dsa/mock-interviews/execute`, `GET /api/dsa/export`, `POST /api/dsa/import`, `POST /api/dsa/reset` |
| **MCP & OAuth** | 9     | `POST/OPTIONS /api/mcp`, `GET/POST /api/mcp/tokens`, `DELETE /api/mcp/tokens/[id]`, `POST /api/mcp/oauth/register`, `POST /api/mcp/oauth/authorize`, `POST /api/mcp/oauth/token`, `POST /api/mcp/oauth/revoke`, `GET /api/mcp/oauth/protected-resource`, `GET /api/mcp/oauth/authorization-server`                                              |

`next.config.ts` rewrites standard OAuth discovery paths to the API handlers:

- `/.well-known/oauth-protected-resource` (+ `/:path*`) → `/api/mcp/oauth/protected-resource`
- `/.well-known/oauth-authorization-server` → `/api/mcp/oauth/authorization-server`

---

## 9. State Management & Optimistic Synchronization

Four Zustand stores under `store/` manage client state:

- `store/roadmap-store.tsx`: Holds `RoadmapSnapshot`; applies 0ms optimistic updates for subtopic toggles, topic notes/status, and start dates, rolling back to the prior snapshot on API failure.
- `store/dsa-store.tsx`: Holds `DSASnapshot` and an in-memory `undoStack` (max 10 snapshots). Requires `authGate.isAuthenticated` for server-persisted mutations.
- `store/three-store.ts`: Persists user 3D rendering preference (`"on" | "reduced" | "off"`).
- `store/ui-store.ts`: Manages transient UI state (command palette, drawers, view toggles).

---

## 10. OKLCH Design Tokens & Guardrails

1. **Single Source of Truth**: `lib/theme/tokens.ts` defines all colors in `oklch(...)` across three themes (`black` [default], `purple`, `light`) and track phase ramps (`backend`, `ai-engineer`, `dsa`).
2. **Deterministic Codegen**: `npm run tokens` runs `scripts/generate-themes.ts` to emit `app/themes.css` and `app/icon.svg`.
3. **CI Enforcement**: `npm run theme:check` runs `npm run tokens:check` and `scripts/check-theme-colors.mjs`, failing if generated files are stale or if any hex, `rgb()`, or raw Tailwind palette class appears outside `lib/theme/`.

---

## 11. 3D TrackWorld Rendering Engine

`lib/three-fallback.ts` governs graceful degradation for the Three.js / React Three Fiber (`@react-three/fiber` + `@react-three/drei`) procedural TrackWorld scene:

```mermaid
flowchart TD
    Start([Page Load]) --> EnvCheck{"NEXT_PUBLIC_ENABLE_3D === 'false'?"}
    EnvCheck -- Yes --> Poster[Render Static SVG Poster]
    EnvCheck -- No --> PrefOff{"userPreference === 'off'?"}
    PrefOff -- Yes --> Poster
    PrefOff -- No --> SaveData{"navigator.connection.saveData?"}
    SaveData -- Yes --> Poster
    SaveData -- No --> WebGL{"webglAvailable()?"}
    WebGL -- No --> Poster
    WebGL -- Yes --> StaticCheck{"prefersReducedMotion or userPreference === 'reduced'?"}
    StaticCheck -- Yes --> Static3D[Render 1 Static 3D Frame]
    StaticCheck -- No --> Full3D["Full Interactive 3D Canvas<br/>(Drei PerformanceMonitor DPR scaling)"]
```

Every `<canvas>` carries `aria-hidden="true"` alongside an accessible DOM equivalent.

---

## 12. E2B Sandboxed Code Execution

`lib/dsa/sandbox-runner.ts` (re-exported via `lib/dsa/sandbox.ts` for Next.js) executes user solutions against problem test suites (`lib/dsa/sandbox-tests.ts`) using `@e2b/code-interpreter`:

- **Supported languages (`sandboxLanguageSchema`)**: `python`, `javascript`, `typescript`, `java`, `cpp`.
- **Limits**: `SANDBOX_TIMEOUT_MS = 5000` (configurable up to `15000ms` via MCP `timeoutMs`), `50KB` (`51,200` bytes) source limit, `stdout`/`stderr` capped at 4,000 chars in MCP responses.
- **Configuration**: Requires `E2B_API_KEY`. When unset, throws `SandboxConfigError` (`503`, code `SANDBOX_NOT_CONFIGURED`).
- **Result parsing**: Runners emit a structured line prefixed with `__SANDBOX_RESULT__=`, parsed against `sandboxExecuteResponseSchema`.

---

## 13. Model Context Protocol (MCP) Integration

Roadmap Tracker exposes its DSA engine over MCP in two modes:

1. **Local Stdio Server (`mcp/dsa-server.ts`)**: Compiled with `npm run mcp:build` to `dist/mcp/dsa-server.js` (or run via `npx tsx mcp/dsa-server.ts`). `mcp/runtime.ts` redirects `console.log`/`info`/`debug` to `stderr` and loads `.env`/`.env.local` quietly so `stdout` carries only JSON-RPC frames.
2. **Hosted HTTP Server (`POST /api/mcp`)**: Uses `WebStandardStreamableHTTPServerTransport` (`enableJsonResponse: true`, `maxDuration = 60`, `120 req/min/token` rate limit). Authenticated via OAuth 2.1 (`dsa_at_*`, PKCE `S256`, rotating `dsa_rt_*` refresh tokens) or Personal Access Tokens (`dsa_pat_*` managed at `/settings/mcp`), with scope enforcement (`dsa:read`, `dsa:write`, `dsa:sandbox`) and audit logging (`mcp_audit_log`).

See [docs/MCP.md](./MCP.md) for the complete reference of all 19 tools, 4 static resources, 2 resource templates, 4 prompts, OAuth 2.1 flows, and client configs.

---

## 14. Architecture Decision Records (ADRs)

Key architectural decisions are recorded in `docs/adr/`:

- [ADR 0002: Multi-Track Architecture](./adr/0002-multi-track.md)
- [ADR 0003: TypeScript-Only Content & 3D Visualizer](./adr/0003-ts-only-and-3d.md)
- [ADR 0004: Interactive 3D Scene Art Direction](./adr/0004-interactive-3d.md)
- [ADR 0005: Theme System Architecture](./adr/0005-theme-system.md)
- [ADR 0006: Exploded Stack Interaction](./adr/0006-exploded-stack.md)
- [ADR 0007: Missing Theme Root Cause Analysis](./adr/0007-missing-theme-rca.md)
- [ADR 0008: MCP Server & OAuth 2.1](./adr/0008-mcp-server-and-oauth.md)
