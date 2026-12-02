# DSA Tracker

> Local-first, server-authoritative multi-track engineering roadmap and DSA 2026-27 mastery platform with spaced repetition, interactive visualizers, E2B sandboxed mock interviews, and a dual-transport MCP server.

[![CI](https://github.com/shobhitsahani/DSA-Tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/shobhitsahani/DSA-Tracker/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Demo-backend--roadmap0x.vercel.app-000000)](https://backend-roadmap0x.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-16.4.5-black)](package.json)
[![React](https://img.shields.io/badge/React-19.3.0-149eca)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178c6)](package.json)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45.4-c5f74f)](package.json)
[![MCP SDK](https://img.shields.io/badge/MCP_SDK-1.32.2-6e56cf)](package.json)

Repository: [github.com/shobhitsahani/DSA-Tracker](https://github.com/shobhitsahani/DSA-Tracker) · Live Demo: [backend-roadmap0x.vercel.app](https://backend-roadmap0x.vercel.app)

## Table of Contents

1. [Overview](#1-overview)
2. [Screenshots](#2-screenshots)
3. [Tech Stack](#3-tech-stack)
4. [System Design](#4-system-design)
5. [High-Level Design (HLD)](#5-high-level-design-hld)
6. [Low-Level Design (LLD)](#6-low-level-design-lld)
7. [MCP Server & E2B Sandbox](#7-mcp-server--e2b-sandbox)
8. [Getting Started](#8-getting-started)
9. [Testing & Quality Gates](#9-testing--quality-gates)
10. [Deployment](#10-deployment)
11. [Troubleshooting](#11-troubleshooting)
12. [Project Meta](#12-project-meta)
13. [Agent & Customization Files](#13-agent--customization-files)

---

## 1. Overview

### Problem

Self-taught engineers and interview candidates juggle fragmented spreadsheets, static GitHub roadmaps, disconnected coding problem lists, and ad-hoc notes. Progress is hard to project onto a calendar, revision intervals are forgotten, and AI coding assistants lack structured access to what the learner has already mastered.

### Solution

DSA Tracker treats **curriculum as typed code** (`content/`) and pairs it with **per-owner mutable state** in PostgreSQL (with automatic local JSON fallback when `DATABASE_URL` is unset). A single consolidated snapshot (`RoadmapSnapshot` for tracks, `DSASnapshot` for DSA) drives list/graph views, calendar-anchored timelines, SM-2 spaced repetition, readiness scoring, interactive algorithm visualizers, E2B-sandboxed mock interviews, and a 19-tool Model Context Protocol (MCP) server.

### Key Features

- **Multi-Track Syllabus Platform**: Unified switcher across Backend Engineer, AI Engineer, and DSA 2026-27 tracks with cross-track topic mirroring (`linkedTopicId`).
- **Dual Roadmap Views & Field Log**: High-density phase/topic checklist with slide-over drawers (`?view=list`), interactive `@xyflow/react` dependency graphs (`?view=graph`), 12-week activity heatmaps, streaks, and JSON export/import with undo.
- **Full DSA Mastery Suite (`/dsa`)**: 19 phase lessons (15 structured sections each), 180 curated problems, SM-2 spaced-repetition queue, 5-component readiness engine, algorithm visualizers (arrays, linear, trees/heaps, graphs, recursion/DP), and timed mock interviews.
- **Sandboxed Code Execution**: Server-side E2B Code Interpreter execution (`python`, `javascript`, `typescript`, `java`, `cpp`) with structured test-case grading and 5s timeout guard.
- **Dual-Transport MCP Server**: Local `stdio` server (`dist/mcp/dsa-server.js`) and hosted Streamable HTTP endpoint (`POST /api/mcp`) with OAuth 2.1 + PKCE and Personal Access Tokens (`dsa_pat_*`).
- **Triple OKLCH Theme System & 3D Landing**: Matte `Black`, `Purple`, and `Light` themes compiled from `lib/theme/tokens.ts`, plus an interactive Three.js / React Three Fiber Exploded Stack (`TrackWorld`) with hardware/motion fallback.

### Audience

- **Software engineers** following structured Backend, AI Engineering, or DSA interview prep roadmaps.
- **AI-assisted learners** connecting Claude Desktop, Cursor, VS Code, OpenCode, or Antigravity to their live study state via MCP.

### Verified Track Counts

Counts verified directly from `content/tracks/` and `content/dsa/index.ts`:

| Track                                | Route          | Phases | Topics | Subtopics | Problems | Lessons |           Resources | Est. Weeks |
| ------------------------------------ | -------------- | -----: | -----: | --------: | -------: | ------: | ------------------: | ---------: |
| **Backend Engineer**                 | `/backend`     |      4 |     11 |        52 |        — |       — |            45 topic |         36 |
| **AI Engineer**                      | `/ai-engineer` |      5 |     28 |        98 |        — |       — |            50 topic |         28 |
| **DSA 2026-27** (`trackContents`)    | `/dsa/roadmap` |     19 |     39 |       100 |        — |       — |            72 topic |         26 |
| **DSA Curriculum** (`dsaCurriculum`) | `/dsa`         |     19 |     39 |       100 |      180 |      19 | 72 topic + 53 phase |         26 |

### Non-Goals

- Not a multi-user social network, leaderboard, or public profile directory (all state is strictly scoped to `owner_id`).
- Not a generic arbitrary-problem online judge (sandbox test suites target the 180 curated curriculum problems).
- Not a runtime CSS-in-JS theme engine (themes are statically compiled into `app/themes.css` and enforced in CI).

---

## 2. Screenshots

Existing 3D and track captures are checked into [`scripts/screenshots/3d/`](scripts/screenshots/3d):

| Surface                       | Dark (1440px)                                                            | Light (1440px)                                                             |
| ----------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| **Landing (`TrackWorld` 3D)** | ![Home Dark](scripts/screenshots/3d/home-desktop-dark.png)               | ![Home Light](scripts/screenshots/3d/home-desktop-light.png)               |
| **Backend Roadmap**           | ![Backend Dark](scripts/screenshots/3d/backend-desktop-dark.png)         | ![Backend Light](scripts/screenshots/3d/backend-desktop-light.png)         |
| **AI Engineer Roadmap**       | ![AI Engineer Dark](scripts/screenshots/3d/ai-engineer-desktop-dark.png) | ![AI Engineer Light](scripts/screenshots/3d/ai-engineer-desktop-light.png) |

To capture fresh full-page screenshots across `375px`, `768px`, and `1440px` viewports in `dark` and `light` themes against a running server:

```bash
npm run screenshots
# Optional overrides: SCREENSHOT_BASE_URL, SCREENSHOT_DIR, SCREENSHOT_PATHS="/,/backend,/dsa"
```

---

## 3. Tech Stack

All versions verified from [`package.json`](package.json):

| Layer               | Package / Tool                                         | Version                                       | Why Chosen                                                                                                        |
| ------------------- | ------------------------------------------------------ | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Framework**       | `next` / `react` / `react-dom`                         | `^16.4.5` / `^19.3.0`                         | App Router SSR for instant initial snapshots + Route Handlers for REST and hosted MCP.                            |
| **Language**        | `typescript`                                           | `^6.0.3`                                      | Strict typing (`strict: true`, `noUncheckedIndexedAccess: true`) shared across UI, DB, and MCP.                   |
| **Database & ORM**  | `postgres` + `drizzle-orm` / `drizzle-kit`             | `^4.0.0` / `^0.45.4` / `^0.31.11`             | Type-safe SQL schema (`23` active + `1` deprecated table) with `prepare: false` compatibility for Neon/PgBouncer. |
| **Validation**      | `zod`                                                  | `^4.6.7`                                      | Single-source request, backup file, and MCP tool I/O schema validation.                                           |
| **Client State**    | `zustand`                                              | `^5.0.16`                                     | Lightweight store holding `RoadmapSnapshot` / `DSASnapshot` with 0ms optimistic rollback.                         |
| **UI & Styling**    | `tailwindcss` / `@base-ui/react` / `shadcn`            | `^4.3.4` / `^1.9.0` / `^4.23.0`               | OKLCH token-driven styling and accessible headless primitives (migrated from Radix).                              |
| **Graphs & Charts** | `@xyflow/react` / `recharts`                           | `^12.12.1` / `^3.8.0`                         | Interactive roadmap DAGs and analytics charts for readiness/activity.                                             |
| **3D & Motion**     | `three` / `@react-three/fiber` / `drei` / `motion`     | `^0.187.0` / `^9.8.2` / `^10.7.9` / `^14.9.1` | Interactive `TrackWorld` Exploded Stack on landing with `PerformanceMonitor` gating.                              |
| **MCP & Sandbox**   | `@modelcontextprotocol/sdk` / `@e2b/code-interpreter`  | `^1.32.2` / `^2.9.1`                          | Standard stdio + WebStandard Streamable HTTP MCP and isolated multi-language code execution.                      |
| **Auth Mailer**     | `nodemailer`                                           | `^10.6.1`                                     | SMTP magic-link delivery with `E2E_AUTH_BYPASS_SMTP` / local preview fallback.                                    |
| **Testing & QA**    | `vitest` / `@playwright/test` / `@axe-core/playwright` | `^5.1.0` / `^1.64.1` / `^4.14.0`              | Fast Node unit/integration tests plus headless Chromium E2E and WCAG AA a11y checks.                              |

---

## 4. System Design

### Context Diagram

_Caption: External actors and third-party services interacting with DSA Tracker._

```mermaid
flowchart LR
    Learner["Learner (Browser)"]
    AIClient["AI Client (Claude / Cursor / VS Code / OpenCode)"]
    WebApp["DSA Tracker Web & API (Next.js 16)"]
    LocalMCP["Local MCP Server (stdio)"]
    Postgres[("PostgreSQL 17 / Neon")]
    JSONStore[("Local JSON Store (.data/)")]
    E2B["E2B Code Interpreter Sandbox"]
    SMTP["SMTP Mailer (Magic Links)"]

    Learner -->|HTTPS / Cookies| WebApp
    AIClient -->|Streamable HTTP + OAuth 2.1 / PAT| WebApp
    AIClient -->|JSON-RPC over stdio| LocalMCP
    WebApp -->|SQL / Advisory Locks| Postgres
    WebApp -.->|Fallback when DB unset| JSONStore
    LocalMCP -->|SQL / Advisory Locks| Postgres
    LocalMCP -.->|Fallback when DB unset| JSONStore
    WebApp -->|Run Mock Tests| E2B
    LocalMCP -->|Run Sandbox Tests| E2B
    WebApp -->|Send Auth Link| SMTP
```

### Container Diagram

_Caption: Internal runtime containers inside the Next.js application, shared domain core, and persistence layer._

```mermaid
flowchart TB
    Browser["Browser Client (React 19 + Zustand + R3F + React Flow)"]
    Proxy["Next.js Proxy (proxy.ts)"]
    Pages["App Router RSC Pages (app/)"]
    RestAPI["REST Route Handlers (app/api/*)"]
    McpHTTP["Hosted MCP Endpoint (/api/mcp + OAuth 2.1)"]
    McpStdio["Stdio MCP Entrypoint (mcp/dsa-server.ts)"]
    Domain["Pure Domain Engines (lib/progress, lib/dsa/*)"]
    Service["Persistence Services (roadmap-server, dsa/service)"]
    Drizzle["Drizzle ORM + pg_advisory_xact_lock"]
    LocalFS["Atomic File Mutex (.lock + JSON)"]

    Browser -->|Requests| Proxy
    Proxy -->|x-track-slug + last_track| Pages
    Browser -->|Mutations| RestAPI
    McpHTTP -->|Tool Calls| Service
    McpStdio -->|Tool Calls| Service
    Pages -->|Initial Snapshot| Service
    RestAPI -->|Validated Payload| Service
    Service --> Domain
    Service -->|DATABASE_URL set| Drizzle
    Service -->|Fallback| LocalFS
```

### Functional & Non-Functional Requirements

- **Functional**: Multi-track curriculum browsing (list + graph), subtopic/topic/note/start-date persistence, DSA problem mastery + SM-2 spaced repetition, 5-component interview readiness scoring, algorithm visualizers, timed mock interviews with E2B sandbox execution, magic-link authentication, JSON backup export/import with undo, and 19 MCP tools + 6 resources/templates + 4 prompts.
- **Non-Functional**: 0ms perceived mutation latency via optimistic client updates with guaranteed rollback; strict `owner_id` tenant isolation; static OKLCH theme compilation verified in CI; WebGL 3D progressive enhancement with static/off fallbacks; stdio MCP frame safety (`stdout` reserved strictly for JSON-RPC).

### Key Architectural Decisions (ADRs)

| Decision                           | Summary                                                                                                        | Reference                                         |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Multi-track & per-user state**   | Split immutable `content/` from `owner_id`-scoped state tables; support `linkedTopicId` cross-track mirroring. | [ADR 0002](docs/adr/0002-multi-track.md)          |
| **TS-only AI track & 3D default**  | Restrict AI Engineer track to TypeScript; keep 3D landing canvas on by default except explicit kill switches.  | [ADR 0003](docs/adr/0003-ts-only-and-3d.md)       |
| **Interactive 3D UI**              | Upgrade `TrackWorld` into an interactive landing navigator synchronized with track selection.                  | [ADR 0004](docs/adr/0004-interactive-3d.md)       |
| **Triple OKLCH theme system**      | Compile `Black`, `Purple`, and `Light` themes from `lib/theme/tokens.ts` to `app/themes.css`.                  | [ADR 0005](docs/adr/0005-theme-system.md)         |
| **Exploded Stack 3D metaphor**     | Replace `TrackMonolith` with layered Exploded Stack geometry in `TrackWorld`.                                  | [ADR 0006](docs/adr/0006-exploded-stack.md)       |
| **Missing Purple theme RCA**       | Root-cause analysis and CI guardrails (`theme:check`) preventing token/CSS drift.                              | [ADR 0007](docs/adr/0007-missing-theme-rca.md)    |
| **Dual-transport MCP & OAuth 2.1** | Decouple `lib/dsa/service.ts` from `next/headers`; expose stdio + `/api/mcp` with PKCE OAuth 2.1 & PATs.       | [ADR 0008](docs/adr/0008-mcp-server-and-oauth.md) |

### Scalability, Reliability, Security & Observability

- **Scalability**: `getRoadmapSnapshot()` and `getDSASnapshotForOwner()` load compact curriculum/state in flat queries (`prepare: false` for serverless pooling) and compute derived views in memory.
- **Reliability**: Dual-mode persistence (`withDualMode`) automatically falls back to atomic `.lock`-guarded JSON files when `DATABASE_URL` is absent or unreachable; PostgreSQL writes use `db.transaction()` with `pg_advisory_xact_lock` keyed on `ownerId`.
- **Security**: `httpOnly`, `sameSite: "lax"` `dsa_session` cookies (`sha256` hashed in DB); 10-minute single-use magic-link tokens; OAuth 2.1 PKCE (`S256`) + refresh-token rotation with reuse family revocation; scoped Bearer tokens (`dsa:read`, `dsa:write`, `dsa:sandbox`); sliding-window rate limiting on auth and MCP routes; `E2E_AUTH_BYPASS_SMTP` / `E2B_API_KEY` kept strictly server-side.
- **Observability**: Hosted MCP writes fire-and-forget rows to `mcp_audit_log` (`userId`, `clientId`, `tool`, `ok`, `durationMs`); `@vercel/analytics` tracks web page views; `jsonError()` logs unexpected 500s server-side while returning sanitized `INTERNAL` JSON errors.

---

## 5. High-Level Design (HLD)

### Architecture Diagram

```mermaid
flowchart LR
    subgraph Client["Client Tier (Browser)"]
        RSC["Hydrated React 19 UI"]
        Stores["Zustand Stores (roadmap-store, dsa-store, three-store, ui-store)"]
        CAPI["lib/client-api.ts"]
        RSC --> Stores --> CAPI
    end

    subgraph Server["Application Tier (Next.js 16 / Node 22)"]
        Routes["31 Route Handlers (app/api/*)"]
        Auth["lib/auth/* + lib/mcp/auth.ts"]
        Services["lib/roadmap-server.ts + lib/dsa/service.ts"]
        Engines["Pure Engines (progress, timeline, readiness, revision)"]
        Routes --> Auth --> Services --> Engines
    end

    subgraph Data["Data & External Tier"]
        PG[("PostgreSQL 17 (23 Tables)")]
        FS[("Local JSON (.data/users/*.json)")]
        E2B["E2B Sandbox API"]
    end

    CAPI -->|JSON / HTTP| Routes
    Services --> PG
    Services -.->|Fallback| FS
    Routes --> E2B
```

### Tier Responsibilities

1. **Client Tier**: Hydrates from Server Component snapshots, renders list/graph/visualizer/mock UI, applies 0ms optimistic updates in Zustand, and rolls back with Sonner error toasts if HTTP mutations fail.
2. **Application Tier**: Validates payloads with Zod, resolves `ownerId` from `dsa_session` cookies (or `DSA_OWNER_ID` / Bearer token for MCP), executes pure domain calculations, and wraps persistence in transactions or file locks.
3. **Data & External Tier**: Stores immutable curriculum + `owner_id`-scoped state in PostgreSQL or `.data/users/<ownerId>.json`, sends magic links via SMTP, and runs untrusted user code in ephemeral E2B sandboxes.

### Core Data Flows

- **Page Load**: `proxy.ts` sets `x-track-slug` and `last_track` cookie → Server Component calls `getRoadmapSnapshot(track)` or `getDSASnapshotForOwner()` → hydrates Zustand provider → client renders immediately.
- **Mutation**: UI triggers store action → store clones pre-mutation snapshot, applies pure optimistic update → `apiRequest()` calls `PATCH/POST /api/...` → server validates via Zod, writes DB/JSON, returns updated snapshot or error → store commits or rolls back.
- **Import / Export**: Export (`GET /api/export` or `/api/dsa/export`) serializes versioned JSON (`backend-roadmap-progress` v1/v2 or `dsa-tracker-backup` v1); Import validates schema, snapshots current state onto an in-memory undo stack (max 10 in `dsa-store` / `service.ts`), and overwrites owner state.
- **MCP Tool Call**: Client sends `tools/call` over `stdio` or `POST /api/mcp` → `mcp/tools-*.ts` validates Zod input, calls Next-free `lib/dsa/service.ts` (or `lib/dsa/sandbox-runner.ts`), and returns structured JSON + clickable `links`.

---

## 6. Low-Level Design (LLD)

### Verified Repository Structure

```text
DSA-Tracker/
├── .agents/                    # Agent skills (impeccable, migrate-radix-to-base, shadcn, threejs-r3f)
├── .codex/                     # Codex agent config & skills
├── .github/                    # GitHub agents, hooks, skills, and workflows/ci.yml
├── .husky/                     # Git hooks (pre-commit -> lint-staged, commit-msg -> commitlint)
├── .impeccable/                # Design/aesthetic project metadata
├── app/                        # Next.js 16 App Router pages & 31 API routes
│   ├── (product)/
│   │   ├── [track]/            # /backend, /ai-engineer (+ /log, /timeline, /opengraph-image)
│   │   ├── dsa/                # /dsa (+ /analytics, /dashboard, /log, /practice, /revision, /roadmap, /settings, /timeline, /topics/[topicId], /visualizers)
│   │   ├── journey/            # /journey cross-track overview
│   │   └── settings/           # /settings & /settings/mcp (PAT management)
│   ├── api/                    # 31 Route Handlers (auth, roadmap, dsa, mcp)
│   ├── oauth/authorize/        # OAuth 2.1 PKCE consent UI
│   ├── welcome/back/           # Magic-link verification landing page
│   ├── layout.tsx, page.tsx, providers.tsx, globals.css, themes.css, icon.svg
├── components/                 # UI components (app/, auth/, command/, dashboard/, dsa/, graph/, landing/, mcp/, roadmap/, theme/, three/, ui/)
├── content/                    # Immutable curriculum as code
│   ├── schema.ts               # Track content Zod schemas
│   ├── tracks/                 # backend.ts, ai-engineer.ts, dsa.ts, index.ts
│   └── dsa/                    # schema.ts, index.ts, phases-0-to-6.ts, phases-7-to-12.ts, phases-13-to-18.ts
├── db/                         # Drizzle ORM client (index.ts), 23-table schema (schema.ts), migrate.ts, seed.ts
├── docs/                       # ARCHITECTURE.md, mcp-design.md, MCP.md, adr/0002..0008
├── drizzle/                    # SQL migrations + meta/_journal.json (note: 0003_dsa_tracker & 0004_mock_sandbox orphaned on disk)
├── lib/                        # Pure engines & server/client helpers
│   ├── auth/                   # local-store.ts, mailer.ts, rate-limit.ts, session.ts, tokens.ts
│   ├── dsa/                    # backup.ts, local-store.ts, mock-interview.ts, progress.ts, readiness.ts, revision.ts, sandbox*.ts, server.ts, service.ts, timeline.ts, visualizers/
│   ├── mcp/                    # auth.ts, http.ts, local-store.ts, oauth.ts, rate-limit.ts, scopes.ts, store.ts, tokens.ts
│   └── theme/                  # color.ts, config.ts, generate.ts, theme-script.ts, tokens.ts
├── mcp/                        # Dual-transport MCP server (dsa-server.ts, runtime.ts, tools*.ts, resources.ts, prompts.ts, helpers.ts, dsa.ts, roadmap.ts)
├── scripts/                    # generate-themes.ts, check-theme-colors.mjs, validate-mcp-curriculum.ts, mcp-smoke.ts, screenshots*.ts (+ scripts/screenshots/3d/)
├── store/                      # Zustand stores (roadmap-store.tsx, dsa-store.tsx, three-store.ts, ui-store.ts)
├── tests/                      # Vitest unit/integration tests + tests/e2e/ Playwright specs
├── types/                      # roadmap.ts, dsa.ts
├── AGENTS.md, GOAL.md, PRODUCT.md, DESIGN.md, DESIGN-3D.md
├── CHANGELOG.md, CODE_OF_CONDUCT.md, CONTRIBUTING.md, LICENSE, SECURITY.md
├── .env.example, compose.yaml, drizzle.config.ts, next.config.ts, proxy.ts, vercel.json
├── commitlint.config.mjs, eslint.config.mjs, lint-staged.config.mjs, playwright.config.ts, tsconfig.json, vitest.config.mts
└── opencode.json, skills-lock.json, package.json
```

### Module Responsibilities & Core Signatures

- **`lib/roadmap-server.ts`**: Dual-mode track persistence (`getRoadmapSnapshot(trackSlug?)`, `setSubtopicDone(...)`, `updateTopicState(...)`, `setStartDate(...)`, `resetProgress(trackSlug, ownerId?)`, `importProgress(file, ownerId?)`).
- **`lib/dsa/service.ts`**: Next-free DSA persistence used by both API routes and MCP (`resolveDSAOwnerId(ownerId?)`, `getDSASnapshotForOwner(ownerId?)`, `logDSAProblemAttempt(...)`, `updateDSAProblemMeta(...)`, `logDSARevisionAttempt(...)`, `updateDSALessonProgress(...)`, `updateDSAStudyGoals(...)`, `createDSAMockInterview(...)`, `completeDSAMockInterview(...)`, `exportDSABackupForOwner(...)`, `importDSABackup(...)`, `resetDSAProgress(...)`).
- **`lib/progress.ts` & `lib/timeline.ts`**: Pure track calculations (`deriveTopicStatus`, `phaseProgress`, `roadmapProgress`, `calculateStreak`, `buildHeatmap`, `buildTimeline`).
- **`lib/dsa/readiness.ts`, `lib/dsa/revision.ts`, `lib/dsa/timeline.ts`**: Pure DSA engines (`calculateDSAReadiness`, `computeNextRevisionSchedule`, `classifyRevisionBucket`, `buildRevisionQueue`, `applyRevisionAttempt`, `buildDSATimeline`).

### Core Types Diagram

```mermaid
classDiagram
    class RoadmapSnapshot {
        +Track track
        +TrackSummary[] tracks
        +PhaseWithTopics[] phases
        +Settings settings
        +Activity[] activity
    }
    class PhaseWithTopics {
        +string id
        +string title
        +Topic[] topics
    }
    class Topic {
        +string id
        +TopicStatus status
        +string notes
        +boolean mirrored
        +Subtopic[] subtopics
        +Resource[] resources
    }
    class DSASnapshot {
        +UserProblemProgress[] problems
        +ProblemAttempt[] attempts
        +RevisionAttempt[] revisions
        +LessonProgress[] lessons
        +DailyActivityEntry[] dailyActivity
        +StudyGoalSettings settings
        +MockInterviewSession[] mockInterviews
    }
    RoadmapSnapshot --> PhaseWithTopics
    PhaseWithTopics --> Topic
```

### Database Schema (23 Active + 1 Deprecated Table, 4 Enums)

Enums in [`db/schema.ts`](db/schema.ts): `topic_status`, `activity_kind`, `dsa_problem_status`, `dsa_revision_outcome`.

```mermaid
erDiagram
    tracks ||--o{ phases : contains
    phases ||--o{ topics : contains
    topics ||--o{ subtopics : contains
    topics ||--o{ resources : links
    topics o|--o| topics : linkedTopicId
    users ||--o{ sessions : owns
    users ||--o{ mcp_tokens : issues
    mcp_clients ||--o{ mcp_authorization_codes : requests
    users ||--o{ mcp_authorization_codes : approves
```

All tables in [`db/schema.ts`](db/schema.ts):

- **Content (5)**: `tracks`, `phases`, `topics` (has deprecated `status`, `notes`), `subtopics` (has deprecated `done`), `resources`
- **Roadmap State (5)**: `user_topic_state`, `user_subtopic_state`, `track_settings`, `settings` (deprecated singleton), `activity`
- **DSA State (7)**: `dsa_user_problem_progress`, `dsa_problem_attempts`, `dsa_revision_attempts`, `dsa_lesson_progress`, `dsa_daily_activity`, `dsa_study_goals`, `dsa_mock_interviews`
- **Auth (3)**: `users`, `sessions`, `auth_tokens`
- **MCP Hosted Auth (4)**: `mcp_clients`, `mcp_authorization_codes`, `mcp_tokens`, `mcp_audit_log`

> **Orphan Migration Note**: `drizzle/meta/_journal.json` tracks 5 entries (`0000_smooth_snowbird`, `0001_zippy_riptide`, `0002_ai_ts_only`, `0003_dark_ronan`, `0004_robust_mockingbird`). Two extra SQL files (`0003_dsa_tracker.sql` and `0004_mock_sandbox.sql`) exist on disk in `drizzle/` but are **not** registered in `_journal.json` and are skipped by `drizzle-kit migrate`. Use `npx drizzle-kit push` (as in `vercel.json`) when syncing schema changes directly.

### Full API Reference (31 Route Handlers)

| Group           | Method & Path                              | Purpose                                                                       |
| --------------- | ------------------------------------------ | ----------------------------------------------------------------------------- |
| **Roadmap (7)** | `GET /api/roadmap?track=`                  | Fetch `RoadmapSnapshot` for active track & owner.                             |
|                 | `PATCH /api/subtopics/[subtopicId]?track=` | Toggle subtopic `done` state & log `activity`.                                |
|                 | `PATCH /api/topics/[topicId]?track=`       | Update topic `notes`, `status`, or `clearOverride`.                           |
|                 | `PATCH /api/settings`                      | Set `startDate` for `trackSlug`.                                              |
|                 | `GET /api/export?track=`                   | Download `backend-roadmap-progress` JSON backup.                              |
|                 | `POST /api/import?track=`                  | Validate & restore roadmap progress JSON.                                     |
|                 | `POST /api/reset?track=`                   | Reset owner progress for track.                                               |
| **Auth (4)**    | `POST /api/auth/request-link`              | Issue 10-min magic-link token & send via SMTP (rate-limited).                 |
|                 | `GET, POST /api/auth/verify`               | Verify token, create 30-day `dsa_session` cookie, redirect.                   |
|                 | `GET /api/auth/session`                    | Return current `{ authenticated, user }` session.                             |
|                 | `POST /api/auth/logout`                    | Delete session & clear `dsa_session` cookie.                                  |
| **DSA (11)**    | `GET /api/dsa/snapshot`                    | Fetch `DSASnapshot` for current owner.                                        |
|                 | `PATCH /api/dsa/settings`                  | Update `StudyGoalSettings`.                                                   |
|                 | `PATCH /api/dsa/problems/[id]`             | Update problem `status`, `personalNotes`, `codeSnippet`, `bookmarked`.        |
|                 | `POST /api/dsa/problems/[id]/attempt`      | Log problem attempt, update streak & schedule revision.                       |
|                 | `PATCH /api/dsa/lessons/[id]`              | Record lesson visit, section toggle, completion, or notes.                    |
|                 | `POST /api/dsa/revision`                   | Record SM-2 revision outcome (`again\|hard\|good\|easy`).                     |
|                 | `POST /api/dsa/mock-interview`             | Create or complete a timed mock interview session.                            |
|                 | `POST /api/dsa/mock-interviews/execute`    | Execute code in E2B sandbox for a mock problem.                               |
|                 | `GET /api/dsa/export`                      | Download `dsa-tracker-backup` v1 JSON.                                        |
|                 | `POST /api/dsa/import`                     | Validate & restore DSA backup JSON.                                           |
|                 | `POST /api/dsa/reset`                      | Reset all DSA state for owner.                                                |
| **MCP (9)**     | `POST, OPTIONS, GET, DELETE /api/mcp`      | Hosted Streamable HTTP MCP (`GET/DELETE` return `405`).                       |
|                 | `GET, POST /api/mcp/tokens`                | List or create Personal Access Tokens (`dsa_pat_*`).                          |
|                 | `DELETE /api/mcp/tokens/[id]`              | Revoke a Personal Access Token.                                               |
|                 | `GET /api/mcp/oauth/protected-resource`    | RFC 9728 metadata (rewritten from `/.well-known/oauth-protected-resource`).   |
|                 | `GET /api/mcp/oauth/authorization-server`  | RFC 8414 metadata (rewritten from `/.well-known/oauth-authorization-server`). |
|                 | `POST /api/mcp/oauth/register`             | RFC 7591 dynamic client registration (`token_endpoint_auth_method=none`).     |
|                 | `POST /api/mcp/oauth/authorize`            | Issue 60s PKCE (`S256`) authorization code.                                   |
|                 | `POST /api/mcp/oauth/token`                | Exchange auth code or rotate `refresh_token` (`dsa_at_*` 1h, `dsa_rt_*` 30d). |
|                 | `POST /api/mcp/oauth/revoke`               | RFC 7009 token revocation (always returns `200`).                             |

### Error Model

- **HTTP API (`lib/api.ts`, `lib/errors.ts`)**: `handleRoute()` wraps handlers with `jsonError()`. `UnauthorizedError` returns `401`, `RoadmapError` returns `{ error: { code, message } }` with its HTTP status (`BAD_REQUEST`, `INVALID_JSON`, `INVALID_BODY`, `INVALID_TRACK`, `SANDBOX_NOT_CONFIGURED`), and unhandled errors return `500` `INTERNAL` with `Cache-Control: no-store`.
- **MCP Tools (`mcp/helpers.ts`)**: Tools return structured error codes `INVALID_INPUT`, `NOT_FOUND`, `CONFLICT`, `SANDBOX_NOT_CONFIGURED`, `SANDBOX_FAILED`, and `STORE_ERROR`.

### Client Stores & Optimistic Rollback

- `store/roadmap-store.tsx`: Holds `RoadmapSnapshot` + `pending` mutation state. `toggleSubtopic()`, `saveNotes()`, `saveTopicStatus()`, and `saveStartDate()` apply immediate pure updates (`applySubtopicState`, `withDerivedTrackSummary`), call `apiRequest()`, and restore the previous snapshot on failure.
- `store/dsa-store.tsx`: Holds `DSASnapshot` + `undoStack` (`DSAUndoStack`, max 10) + `pending` state. Supports 0ms optimistic updates for problem meta, attempts, revisions, lessons, settings, mock interviews, and undoable imports/resets.
- `store/three-store.ts` & `store/ui-store.ts`: Manage 3D scene selection/hover state and UI modal/command-palette state.

### Sequence Diagrams

**1. Subtopic Toggle (Optimistic + Rollback)**

```mermaid
sequenceDiagram
    participant UI as Roadmap UI
    participant Store as roadmap-store.tsx
    participant API as PATCH /api/subtopics/[id]
    participant DB as Postgres / JSON Store

    UI->>Store: toggleSubtopic(id, done)
    Store->>Store: Save prevSnapshot, applySubtopicState() (0ms)
    Store->>API: PATCH ?track=backend { done }
    alt Success
        API->>DB: Upsert user_subtopic_state + activity
        API-->>Store: 200 { data: snapshot }
    else Failure
        API-->>Store: 4xx/5xx error
        Store->>Store: Rollback to prevSnapshot + Sonner toast
    end
```

**2. Export / Import with Undo**

```mermaid
sequenceDiagram
    participant UI as Settings / Data UI
    participant API as /api/dsa/export & import
    participant Svc as lib/dsa/service.ts

    UI->>API: GET /api/dsa/export
    API-->>UI: dsa-tracker-backup v1 JSON
    UI->>API: POST /api/dsa/import { backup }
    API->>Svc: importDSABackup()
    Svc->>Svc: Push current state to undoStack (max 10)
    Svc-->>API: Restored DSASnapshot
    API-->>UI: 200 { data: snapshot } + Undo toast
```

**3. Timeline Projection**

```mermaid
sequenceDiagram
    participant UI as Timeline Page
    participant Store as roadmap-store.tsx
    participant Engine as lib/timeline.ts

    UI->>Store: saveStartDate("2026-11-01")
    Store-->>UI: Updated settings.startDate
    UI->>Engine: buildTimeline(phases, startDate)
    Engine-->>UI: expectedWeek, currentWeek, delta, milestone targets
```

**4. MCP Tool Call (Hosted)**

```mermaid
sequenceDiagram
    participant Client as AI Client
    participant Route as POST /api/mcp
    participant Auth as lib/mcp/auth.ts
    participant Svc as lib/dsa/service.ts

    Client->>Route: JSON-RPC tools/call (Bearer dsa_at_*)
    Route->>Auth: Validate token hash, expiry, scopes, rate limit
    Auth-->>Route: { userId, scopes }
    Route->>Svc: Execute tool handler scoped to userId
    Svc-->>Route: Structured result + links
    Route-->>Client: JSON-RPC response + audit log
```

**5. E2B Sandbox Run**

```mermaid
sequenceDiagram
    participant UI as Mock Interview / MCP
    participant Runner as lib/dsa/sandbox-runner.ts
    participant E2B as E2B Code Interpreter

    UI->>Runner: executeInSandbox(code, language, tests)
    Runner->>Runner: Check E2B_API_KEY (else 503 SANDBOX_NOT_CONFIGURED)
    Runner->>E2B: Run wrapped test harness (5000ms timeout)
    E2B-->>Runner: stdout (__SANDBOX_RESULT__=...) + stderr
    Runner-->>UI: passedAll, passedCount, testResults[], runtimeMs
```

### Auth & Tenancy

- **Guest-First**: `lib/owner.ts` defines `GUEST_OWNER_ID = "guest-local"`. Unauthenticated users read/write under `guest-local` (or `DSA_OWNER_ID` in local MCP).
- **Magic-Link Auth**: `POST /api/auth/request-link` generates a 10-minute hashed token in `auth_tokens` and emails `/api/auth/verify?token=...` via `nodemailer`. Verification upserts `users`, creates a 30-day `sessions` row, and sets an `httpOnly` `dsa_session` cookie. All state tables composite-key on `owner_id`.

### Theme System

- **Tokens**: `lib/theme/tokens.ts` defines OKLCH tokens for `black`, `purple`, and `light` themes (plus `system` OS resolution in `lib/theme/config.ts`).
- **Compilation & Guardrails**: `npm run tokens` (`scripts/generate-themes.ts`) compiles `app/themes.css` and `lib/theme/theme-script.ts` (pre-paint FOUC prevention). `npm run theme:check` verifies `app/themes.css` is up to date and fails if any literal hex/rgb color exists outside `lib/theme/`.

### 3D Fallback Ladder

`lib/three-fallback.ts` governs `TrackWorld` on the landing page:

1. **Skip 3D (`shouldSkip3D`)**: Skipped only when `NEXT_PUBLIC_ENABLE_3D === "false"`, user preference is `"off"`, `navigator.connection.saveData` is true, or `webglAvailable()` returns false.
2. **Static Frame (`shouldRenderStatic`)**: Renders a single static WebGL frame when `prefers-reduced-motion: reduce` or user preference is `"reduced"`.
3. **Adaptive Performance**: Uses Drei `PerformanceMonitor` to scale DPR/points on weaker hardware.

### Rendering & Caching

- Server Components read directly from `lib/roadmap-server.ts` / `lib/dsa/server.ts` for first-paint SSR.
- `proxy.ts` (Next.js 16 middleware convention) extracts the active track slug into `x-track-slug` and persists `last_track` cookie for 1 year.
- All API Route Handlers return `Cache-Control: no-store`; `/api/mcp` sets `runtime = "nodejs"` and `dynamic = "force-dynamic"`.

---

## 7. MCP Server & E2B Sandbox

### What & Why

The DSA Tracker MCP Server exposes the 19-phase curriculum, 180 problems, spaced-repetition queue, readiness analytics, mock interviews, and E2B sandbox runner directly to AI coding assistants. Both transports share the exact same Next-free service layer (`lib/dsa/service.ts`).

For the exhaustive specification—all input/output schemas, sample payloads, OAuth 2.1 endpoints, and copy-paste client configs—see [**`docs/MCP.md`**](docs/MCP.md) and [`mcp/README.md`](mcp/README.md).

### MCP Architecture & Tool Call Sequence

```mermaid
flowchart LR
    StdioClient["Local Client (Claude / Cursor / VS Code)"] -->|stdin/stdout| Stdio["mcp/dsa-server.ts"]
    RemoteClient["Remote Client (OpenCode / Web)"] -->|HTTPS + Bearer| HTTP["app/api/mcp/route.ts"]
    Stdio --> Tools["mcp/tools-*.ts + resources.ts + prompts.ts"]
    HTTP --> Tools
    Tools --> Service["lib/dsa/service.ts"]
    Tools --> Sandbox["lib/dsa/sandbox-runner.ts"]
```

### Stdio vs Hosted `/api/mcp`

| Aspect          | Local Stdio (`mcp/dsa-server.ts`)                                            | Hosted HTTP (`POST /api/mcp`)                                                               |
| --------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Transport**   | `StdioServerTransport` (`stdout` JSON-RPC only; logs redirected to `stderr`) | `WebStandardStreamableHTTPServerTransport` (`enableJsonResponse: true`, `maxDuration = 60`) |
| **Auth**        | Local `DSA_OWNER_ID` env var (default `guest-local`)                         | OAuth 2.1 + PKCE (`S256`) (`dsa_at_*`) or PAT (`dsa_pat_*`)                                 |
| **Persistence** | Postgres (`DATABASE_URL`), `DSA_STORE_PATH`, or `.data/users/<id>.json`      | Requires `DATABASE_URL` (returns `503 database_unavailable` if unset)                       |
| **Rate Limit**  | None (local process)                                                         | `120 req/min/token` (`20 req/min/IP` on `/oauth/register` & `/oauth/token`)                 |

### 19 Tools, 6 Resources & 4 Prompts Summary

- **Core Tools (`mcp/tools-core.ts`, `dsa:read` / `dsa:write`)**: `dsa_get_next_step`, `dsa_list_phases`, `dsa_get_topic_lesson`, `dsa_search_problems`, `dsa_get_problem`, `dsa_update_problem`.
- **Revision, Analytics & Sandbox (`mcp/tools-revision-analytics.ts`, `dsa:read` / `dsa:write` / `dsa:sandbox`)**: `dsa_get_revision_queue`, `dsa_record_revision`, `dsa_get_readiness`, `dsa_get_timeline`, `dsa_run_sandbox_tests`.
- **Workflow & Backups (`mcp/tools-workflow.ts`, `dsa:read` / `dsa:write`)**: `dsa_get_daily_plan`, `dsa_update_lesson_progress`, `dsa_start_mock_interview`, `dsa_get_mock_history`, `dsa_get_settings`, `dsa_update_settings`, `dsa_export_backup`, `dsa_import_backup` (`dryRun: true` default; requires `dryRun: false` + `confirm: true`).
- **Resources (`mcp/resources.ts`)**: 4 static (`dsa://curriculum/summary`, `dsa://progress/snapshot`, `dsa://readiness/weak-areas`, `dsa://settings`) + 2 templates (`dsa://topics/{topicId}`, `dsa://problems/{problemId}`).
- **Prompts (`mcp/prompts.ts`)**: `daily_study_session`, `review_session`, `weak_area_drill`, `mock_interview_coach`.

### Real Verified Sample Outputs (`InMemoryTransport`)

Captured against `content/dsa/index.ts` (19 phases, 180 problems):

- **`dsa_get_next_step`**:
  `Progress: 0/180 problems (0%), 0/19 lessons | Streak: 0d current (0d best) | Due revisions: 0 | Current: Phase 0.1 — DSA Purpose & Asymptotic Analysis (study_lesson) | Next: Phase 0.2 — Recursion, Iteration & Mutability`
- **`dsa_list_phases`**:
  `Phases: 0/19 complete | Problems: 0/180 (0%)` (`phase0`: `order: 0`, `title: "Programming & DSA Foundations"`, `problemsTotal: 0`)
- **`dsa_get_problem(1)`**:
  `#1 Contains Duplicate (contains-duplicate) [Easy] | Phase 1 | Pattern: Hash Set | Optimal: O(n) / O(n) | Key insight: Insert each element into a hash set and return True the moment x in seen.`
- **`dsa_get_readiness`**:
  `Readiness: 0/100 (early) | Milestones: 0/7 | Weak areas: 13 | Breakdown: Independent 0%, Revision 0%, Coverage 0%, Difficulty 0%, Mock 0%`

### E2B Sandbox

`lib/dsa/sandbox-runner.ts` executes up to `51,200` bytes (MCP) / `100,000` chars (API) in `python`, `javascript`, `typescript`, `java`, or `cpp` with a default `SANDBOX_TIMEOUT_MS = 5000` (MCP configurable `1000..15000` ms). Requires server-side `E2B_API_KEY`.

### Client Setup (Quick Reference)

Build the stdio bundle first (`npm run mcp:build` → `dist/mcp/dsa-server.js`), or connect remotely to `https://<your-domain>/api/mcp`:

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["/path/to/DSA-Tracker/dist/mcp/dsa-server.js"],
      "env": {
        "DSA_OWNER_ID": "guest-local",
        "DSA_TIMEZONE": "UTC",
        "DSA_WEB_BASE_URL": "http://localhost:3000"
      }
    }
  }
}
```

See [`docs/MCP.md`](docs/MCP.md) and [`mcp/README.md`](mcp/README.md) for OS-specific paths for Claude Desktop, Cursor, VS Code, Antigravity, and OpenCode.

### MCP Security, Known Issues & Planned

- **Security**: `dsa:read` is always granted; `dsa:write` and `dsa:sandbox` require explicit scope approval. `POST /api/mcp/oauth/token` rotates refresh tokens and revokes the token family on reuse.
- **Known Code-Level Mismatches**:
  1. `toolError()` sets `structuredContent: { error: ... }`, which can trigger `McpError -32602` on strict `outputSchema` validation (e.g. calling `dsa_run_sandbox_tests` without `E2B_API_KEY`).
  2. `studyGoalSettingsSchema.preferredLanguage` allows `"go"` (no `"javascript"`), whereas `sandboxLanguageSchema` allows `"javascript"` (no `"go"`).
  3. `meta` and `links.problem` formats differ slightly between `mcp/tools-core.ts` and `mcp/tools-revision-analytics.ts`.
- **Planned**: Unify `toolError` / `outputSchema` envelopes and align language enums across settings and sandbox schemas.

---

## 8. Getting Started

### Prerequisites

- **Node.js 22+** and **npm** (CI runs on Node `22`)
- **Optional**: Docker / Docker Compose (for local PostgreSQL 17 via [`compose.yaml`](compose.yaml))

### Clean Clone & Setup (Windows / macOS / Linux)

```bash
git clone https://github.com/shobhitsahani/DSA-Tracker.git
cd DSA-Tracker
npm install
```

Copy `.env.example` to `.env`:

```bash
# macOS / Linux
cp .env.example .env

# Windows (PowerShell)
Copy-Item .env.example .env
```

### Choose Persistence Mode

1. **PostgreSQL 17 via `compose.yaml` (Full Features + Hosted MCP)**:
   ```bash
   docker compose up -d
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```
2. **Local JSON Fallback (Zero-DB Quickstart)**:
   Leave `DATABASE_URL` empty in `.env` (or omit running Postgres). State is persisted atomically in `.data/users/guest-local.json`.
   ```bash
   npm run dev
   ```

### Environment Variables (`.env.example`)

| Variable                | Default in `.env.example`                                     | Purpose                                                                  |
| ----------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `DATABASE_URL`          | `postgresql://roadmap:roadmap@localhost:5432/backend_roadmap` | PostgreSQL connection string; unset triggers local JSON fallback.        |
| `NEXT_PUBLIC_ENABLE_3D` | `true`                                                        | Set to `"false"` to disable `TrackWorld` 3D landing canvas globally.     |
| `E2B_API_KEY`           | _(empty)_                                                     | Server-side E2B API key for sandboxed mock interview & MCP tests.        |
| `DSA_STORE_PATH`        | _(empty)_                                                     | Optional flat `DSASnapshot` JSON path when `DATABASE_URL` is unset.      |
| `DSA_OWNER_ID`          | `guest-local`                                                 | Owner scope for local stdio MCP reads/writes.                            |
| `DSA_TIMEZONE`          | _(empty)_                                                     | IANA timezone (e.g., `Asia/Kolkata`, `UTC`) for daily streaks/revisions. |
| `DSA_WEB_BASE_URL`      | `http://localhost:3000`                                       | Base URL for clickable `links` returned by MCP tools/resources.          |
| `AUTH_SECRET`           | _(empty)_                                                     | Secret for magic-link authentication signing/tokens.                     |
| `NEXT_PUBLIC_APP_URL`   | `http://localhost:3000`                                       | Public app origin used in magic-link emails and OAuth metadata.          |
| `SMTP_USER`             | _(empty)_                                                     | SMTP username for `nodemailer` magic-link delivery.                      |
| `SMTP_PASS`             | _(empty)_                                                     | SMTP password for `nodemailer` magic-link delivery.                      |

### NPM Scripts Reference (All 24 Scripts)

| Script         | Command                                                          | Purpose                                                               |
| -------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| `dev`          | `next dev`                                                       | Start Next.js development server.                                     |
| `build`        | `next build`                                                     | Production build.                                                     |
| `start`        | `next start`                                                     | Start production Next.js server.                                      |
| `lint`         | `eslint .`                                                       | Run ESLint (`next/core-web-vitals` + `typescript` + `prettier`).      |
| `typecheck`    | `tsc --noEmit`                                                   | Run TypeScript strict typecheck.                                      |
| `test`         | `vitest run`                                                     | Run Vitest unit & integration suite.                                  |
| `test:watch`   | `vitest`                                                         | Run Vitest in watch mode.                                             |
| `test:e2e`     | `playwright test`                                                | Run Playwright E2E + axe-core a11y suite.                             |
| `format`       | `prettier --write .`                                             | Format codebase with Prettier + Tailwind plugin.                      |
| `format:check` | `prettier --check .`                                             | Verify formatting without writing.                                    |
| `db:generate`  | `drizzle-kit generate`                                           | Generate Drizzle SQL migrations from `db/schema.ts`.                  |
| `db:migrate`   | `tsx db/migrate.ts`                                              | Apply Drizzle migrations.                                             |
| `db:seed`      | `tsx db/seed.ts`                                                 | Seed immutable curriculum content into PostgreSQL.                    |
| `db:studio`    | `drizzle-kit studio`                                             | Launch Drizzle Studio DB browser.                                     |
| `screenshots`  | `tsx scripts/screenshots.ts`                                     | Capture 375/768/1440 dark & light screenshots.                        |
| `tokens`       | `tsx scripts/generate-themes.ts`                                 | Compile `lib/theme/tokens.ts` → `app/themes.css` & `theme-script.ts`. |
| `tokens:check` | `tsx scripts/generate-themes.ts --check`                         | Fail if generated theme files are stale.                              |
| `theme:check`  | `npm run tokens:check && node scripts/check-theme-colors.mjs`    | Verify theme tokens and ban hardcoded hex/rgb outside `lib/theme/`.   |
| `mcp`          | `tsx mcp/dsa-server.ts`                                          | Run stdio MCP server in dev mode.                                     |
| `mcp:build`    | `esbuild mcp/dsa-server.ts ... --outfile=dist/mcp/dsa-server.js` | Bundle stdio MCP server for Node 22.                                  |
| `mcp:check`    | `npm run typecheck && npm run mcp:validate && npm run mcp:build` | Full MCP type, curriculum, and bundle check.                          |
| `mcp:validate` | `tsx scripts/validate-mcp-curriculum.ts`                         | Validate 19 phases, 180 problems, and `practiceBridge` refs.          |
| `mcp:smoke`    | `tsx scripts/mcp-smoke.ts`                                       | Run MCP smoke checks.                                                 |
| `prepare`      | `husky`                                                          | Install Git hooks on `npm install`.                                   |

---

## 9. Testing & Quality Gates

- **Unit & Integration (`npm test`)**: Vitest (`vitest.config.mts`, Node environment) covers `tests/**/*.test.ts` including content integrity, progress/timeline/readiness engines, auth, OAuth 2.1, sandbox runner, visualizers, and MCP routes/stdio (`21` test files, `178` tests).
- **E2E & Accessibility (`npm run test:e2e`)**: Playwright (`playwright.config.ts`) runs Chromium with SwiftShader WebGL and `E2E_AUTH_BYPASS_SMTP=1` across `tests/e2e/*.spec.ts` (auth, DSA platform, mock sandbox, remote MCP, 3D scene, themes, and `@axe-core/playwright` WCAG AA audits).
- **CI Pipeline ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))**: Runs on pushes to `main` and all PRs against a `postgres:17-alpine` service:
  `npm ci` → `npm run lint` → `npm run typecheck` → `npm run theme:check` → `npm test` → `npm run db:migrate` → `npm run db:seed` → `npm run build`.
- **Git Hooks**: `husky` + `commitlint` (`@commitlint/config-conventional`) enforce Conventional Commits on `commit-msg`; `lint-staged` runs `prettier --write` and `eslint --fix --max-warnings=0` on `pre-commit`.

---

## 10. Deployment

### Vercel + Neon PostgreSQL

[`vercel.json`](vercel.json) configures Vercel to install dependencies with `npm ci` and run:

```bash
npx drizzle-kit push --force && npm run db:seed && npm run build
```

1. Provision a PostgreSQL database (e.g., Neon Serverless Postgres) and set `DATABASE_URL` in Vercel environment variables.
2. Set `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL` (your production URL), `SMTP_USER` / `SMTP_PASS`, and optional `E2B_API_KEY`.
3. Deploy; `drizzle-kit push --force` syncs all tables (including tables not yet in `_journal.json`) and `npm run db:seed` idempotently upserts curriculum rows without touching user progress.

### Docker / Local PostgreSQL (`compose.yaml`)

[`compose.yaml`](compose.yaml) provisions `postgres:17-alpine` (`container_name: backend-roadmap-db`, user/pass `roadmap`, db `backend_roadmap`, port `5432`) with a `pg_isready` healthcheck. There is no application `Dockerfile` in the repository; run the Next.js app directly with Node 22+ (note: local Docker daemon was offline during verification, so `compose.yaml` was verified statically and via CI's identical `postgres:17-alpine` service).

### Migrations & Rollback

- **Migrations**: Use `npm run db:migrate` for journaled migrations or `npx drizzle-kit push` when syncing `db/schema.ts` directly (see the orphan-migration note in [Section 6](#database-schema-23-tables-4-enums)).
- **Rollback**: Re-deploy the previous Vercel deployment or revert the commit; deprecated columns (`topics.status`, `topics.notes`, `subtopics.done`, `settings`) are preserved in `db/schema.ts` as a rollback path.

---

## 11. Troubleshooting

| Symptom                                                                                             | Cause                                                                                                           | Fix                                                                                                         |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Hosted `/api/mcp` returns `503 database_unavailable`**                                            | `DATABASE_URL` is unset or unreachable.                                                                         | Configure `DATABASE_URL` in `.env` / hosting provider and run `npm run db:migrate` (or `drizzle-kit push`). |
| **`dsa_run_sandbox_tests` / mock execute fails with `SANDBOX_NOT_CONFIGURED` or `McpError -32602`** | `E2B_API_KEY` is missing on the server.                                                                         | Add `E2B_API_KEY` to `.env` (never prefix with `NEXT_PUBLIC_`).                                             |
| **`npm run theme:check` fails in CI**                                                               | `lib/theme/tokens.ts` was edited without regenerating CSS, or a hex/rgb literal was added outside `lib/theme/`. | Run `npm run tokens` and replace hardcoded colors with CSS custom properties.                               |
| **Magic-link email not arriving in local dev**                                                      | `SMTP_USER` / `SMTP_PASS` are empty.                                                                            | Configure SMTP credentials in `.env` or use `E2E_AUTH_BYPASS_SMTP=1` in test environments.                  |
| **3D `TrackWorld` does not render**                                                                 | `NEXT_PUBLIC_ENABLE_3D=false`, browser `Save-Data` is enabled, user set 3D to `off`, or WebGL is unavailable.   | Check `.env`, browser data-saver settings, and `/settings` 3D preference.                                   |
| **MCP stdio client fails to parse JSON-RPC**                                                        | Unredirected `console.log` writing to `stdout`.                                                                 | Always import `mcp/runtime.ts` first (redirects `console.log/info/debug` to `stderr`).                      |
| **`drizzle-kit migrate` misses DSA/mock tables**                                                    | `0003_dsa_tracker.sql` and `0004_mock_sandbox.sql` are not in `drizzle/meta/_journal.json`.                     | Run `npx drizzle-kit push` to sync schema directly from `db/schema.ts`.                                     |

---

## 12. Project Meta

- **Roadmap**:
  - _Done_: Multi-track Backend & AI Engineer roadmaps, full DSA 2026-27 curriculum (19 phases, 180 problems, 19 lessons), SM-2 revision queue, 5-component readiness engine, 5 algorithm visualizers, E2B mock interviews, magic-link auth, triple OKLCH themes, interactive 3D `TrackWorld`, dual-transport MCP (stdio + OAuth 2.1/PAT hosted HTTP).
  - _In Progress / Planned_: Unify `toolError` + `outputSchema` response envelopes in MCP; align `preferredLanguage` vs `sandboxLanguageSchema` enums; reconcile orphaned Drizzle SQL files with `_journal.json`.
- **Changelog**: See [`CHANGELOG.md`](CHANGELOG.md).
- **ADR Index**: [`docs/adr/`](docs/adr) — `0002-multi-track.md`, `0003-ts-only-and-3d.md`, `0004-interactive-3d.md`, `0005-theme-system.md`, `0006-exploded-stack.md`, `0007-missing-theme-rca.md`, `0008-mcp-server-and-oauth.md` _(Note: `0001` is not present in `docs/adr/`, which starts at `0002`)_.
- **Community & Governance**: [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`SECURITY.md`](SECURITY.md) · [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) · [`LICENSE`](LICENSE) (MIT).
- **Syllabus Source Credits**: Track curricula are sourced and adapted from the Backend Roadmap, AI Engineer Roadmap, and DSA 2026-27 field manuals referenced in `content/tracks/` (`sourceTitle` / `sourceUrl`).
- **Contact**: Open an issue or pull request at [github.com/shobhitsahani/DSA-Tracker](https://github.com/shobhitsahani/DSA-Tracker).

---

## 13. Agent & Customization Files

This repository includes AI-agent instructions, design specs, and workspace skills:

- [`AGENTS.md`](AGENTS.md) — Next.js 16 breaking-change reminder (maintained by `next dev`).
- [`GOAL.md`](GOAL.md), [`PRODUCT.md`](PRODUCT.md), [`DESIGN.md`](DESIGN.md), [`DESIGN-3D.md`](DESIGN-3D.md) — Product requirements, OKLCH design system, and 3D Exploded Stack specifications.
- [`opencode.json`](opencode.json) & [`skills-lock.json`](skills-lock.json) — OpenCode MCP config (`shadcn`) and locked skill versions.
- `.agents/`, `.codex/`, `.impeccable/`, `.github/agents/`, `.github/skills/` — Installed workspace skills (`impeccable`, `migrate-radix-to-base`, `shadcn`, `threejs-react-three-fiber`) and agent hooks.
