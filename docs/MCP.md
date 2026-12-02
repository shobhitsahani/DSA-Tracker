# DSA Tracker MCP Server Reference

Complete reference for the **DSA Tracker Model Context Protocol (MCP)** server—covering both local **stdio** execution and the **hosted HTTP + OAuth 2.1** endpoint (`/api/mcp`), all **19 tools**, **4 static resources**, **2 resource templates**, **4 coaching prompts**, **E2B sandbox** limits, per-OS client configurations, security, troubleshooting, and known/planned items.

---

## Table of Contents

- [1. Transport Modes: Stdio vs. Hosted `/api/mcp`](#1-transport-modes-stdio-vs-hosted-apimcp)
- [2. Hosted OAuth 2.1, Scopes & Personal Access Tokens](#2-hosted-oauth-21-scopes--personal-access-tokens)
- [3. Persistence Modes & Environment Variables](#3-persistence-modes--environment-variables)
- [4. Tool Catalogue (19 Tools)](#4-tool-catalogue-19-tools)
  - [4.1 Tier 1 — Core Study (`mcp/tools-core.ts`)](#41-tier-1--core-study-mcptools-corets)
  - [4.2 Tier 1 — Revision, Analytics & Sandbox (`mcp/tools-revision-analytics.ts`)](#42-tier-1--revision-analytics--sandbox-mcptools-revision-analyticsts)
  - [4.3 Tier 2 — Planning, Lessons, Mocks, Settings & Backups (`mcp/tools-workflow.ts`)](#43-tier-2--planning-lessons-mocks-settings--backups-mcptools-workflowts)
  - [4.4 Real `InMemoryTransport` Sample Outputs](#44-real-inmemorytransport-sample-outputs)
- [5. Resources (4 Static + 2 Templates)](#5-resources-4-static--2-templates)
- [6. Coaching Prompts (4)](#6-coaching-prompts-4)
- [7. E2B Sandboxed Code Execution](#7-e2b-sandboxed-code-execution)
- [8. Client Setup Configs (Per-OS Paths)](#8-client-setup-configs-per-os-paths)
- [9. Security & Audit](#9-security--audit)
- [10. Troubleshooting](#10-troubleshooting)
- [11. Known Mismatches & Planned Items](#11-known-mismatches--planned-items)

---

## 1. Transport Modes: Stdio vs. Hosted `/api/mcp`

| Aspect             | Local Stdio (`mcp/dsa-server.ts`)                                             | Hosted HTTP (`POST /api/mcp`)                                                      |
| ------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Entrypoint**     | `dist/mcp/dsa-server.js` (`npm run mcp:build`) or `npx tsx mcp/dsa-server.ts` | `https://<your-domain>/api/mcp` (`WebStandardStreamableHTTPServerTransport`)       |
| **Transport**      | `StdioServerTransport` (JSON-RPC over `stdin`/`stdout`)                       | Streamable HTTP (`enableJsonResponse: true`, `maxDuration = 60`, `OPTIONS` CORS)   |
| **Authentication** | None (scoped by `DSA_OWNER_ID`, default `guest-local`)                        | OAuth 2.1 Bearer (`dsa_at_*`) or Personal Access Token (`dsa_pat_*`)               |
| **Persistence**    | Postgres (`DATABASE_URL`) or Local JSON (`local-override` / `local-user`)     | **Requires** `DATABASE_URL` (returns `503 database_unavailable` if unset)          |
| **Rate Limit**     | None                                                                          | `120 req/min` per token                                                            |
| **HTTP Methods**   | N/A                                                                           | `POST` (JSON-RPC), `OPTIONS` (204 CORS), `GET`/`DELETE` → `405 Method Not Allowed` |

> **Stdio safety (`mcp/runtime.ts`)**: Before importing `db` or `lib/dsa/service.ts`, `redirectConsoleToStderr()` redirects `console.log`, `console.info`, and `console.debug` to `stderr`, and `loadProjectEnv()` loads `.env` and `.env.local` with `quiet: true` so `stdout` carries only valid JSON-RPC frames.

---

## 2. Hosted OAuth 2.1, Scopes & Personal Access Tokens

### Scopes (`lib/mcp/scopes.ts`)

Every hosted token carries a subset of three scopes (`dsa:read` is always included; default OAuth request is `dsa:read dsa:write`):

| Scope         | Granted Access                                                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dsa:read`    | All read-only tools (`dsa_get_*`, `dsa_list_*`, `dsa_search_*`, `dsa_export_backup`), all 6 resources/templates, and all 4 coaching prompts       |
| `dsa:write`   | `dsa_update_problem`, `dsa_record_revision`, `dsa_update_lesson_progress`, `dsa_start_mock_interview`, `dsa_update_settings`, `dsa_import_backup` |
| `dsa:sandbox` | `dsa_run_sandbox_tests` (E2B code execution)                                                                                                      |

### OAuth 2.1 Endpoints & Discovery

`next.config.ts` rewrites standard `.well-known` paths to `/api/mcp/oauth/*`:

| Endpoint                                         | Method | Purpose                                                                                                                                                    |
| ------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/.well-known/oauth-protected-resource` (+ `/*`) | `GET`  | RFC 9728 Protected Resource Metadata (`/api/mcp/oauth/protected-resource`)                                                                                 |
| `/.well-known/oauth-authorization-server`        | `GET`  | RFC 8414 Authorization Server Metadata (`/api/mcp/oauth/authorization-server`)                                                                             |
| `/api/mcp/oauth/register`                        | `POST` | RFC 7591 Dynamic Client Registration (`token_endpoint_auth_method=none`, HTTPS or loopback `http://`, `20 req/min/IP`)                                     |
| `/oauth/authorize`                               | `GET`  | Browser consent UI (requires magic-link sign-in and PKCE `S256`)                                                                                           |
| `/api/mcp/oauth/authorize`                       | `POST` | Issues single-use authorization code (`60s` TTL)                                                                                                           |
| `/api/mcp/oauth/token`                           | `POST` | Exchanges `authorization_code` or `refresh_token` (`20 req/min/IP`); `dsa_at_*` (`1h` TTL), `dsa_rt_*` (`30d` TTL) with rotation & reuse family revocation |
| `/api/mcp/oauth/revoke`                          | `POST` | RFC 7009 token revocation (always returns `200`)                                                                                                           |

### Personal Access Tokens (PATs)

Clients without OAuth 2.1 support can issue long-lived PATs (`dsa_pat_*`) in the web UI at `/settings/mcp`:

- `GET /api/mcp/tokens` & `POST /api/mcp/tokens`: List or create PATs (default expiry `90` days, max `365` days; rate-limited `10 req/min/user`).
- `DELETE /api/mcp/tokens/[id]`: Revoke a PAT immediately.

---

## 3. Persistence Modes & Environment Variables

`getStoreMode()` in `mcp/runtime.ts` selects persistence in order:

1. **`postgres`**: `DATABASE_URL` is set. Reads/writes run inside `db.transaction(...)` with `pg_advisory_xact_lock` keyed on `ownerId`. Stdio falls back to local JSON only on database unavailability errors.
2. **`local-override`**: `DATABASE_URL` is unset and `DSA_STORE_PATH` is set. Reads/writes a flat `DSASnapshot` JSON file.
3. **`local-user`**: Default when neither is set. Reads/writes `.data/users/<safeOwnerId>.json` (under the `.dsa` key, defaulting to `.data/users/guest-local.json`).

Local JSON writes use an atomic `.lock` file mutex (`O_CREAT | O_EXCL` with stale-lock recovery) and `expectedUpdatedAt` conflict detection.

| Variable           | Default                 | Description                                                                    |
| ------------------ | ----------------------- | ------------------------------------------------------------------------------ |
| `DATABASE_URL`     | _(unset)_               | PostgreSQL connection string (`postgres` mode)                                 |
| `DSA_STORE_PATH`   | _(unset)_               | Flat `DSASnapshot` JSON path (`local-override` mode when `DATABASE_URL` unset) |
| `DSA_OWNER_ID`     | `guest-local`           | Owner scope for stdio reads/writes                                             |
| `DSA_TIMEZONE`     | System timezone         | IANA timezone (e.g., `UTC`, `Asia/Kolkata`) for daily activity & revision keys |
| `DSA_WEB_BASE_URL` | `http://localhost:3000` | Base URL for `links` in tool/resource responses                                |
| `E2B_API_KEY`      | _(unset)_               | Required for `dsa_run_sandbox_tests`                                           |
| `DSA_NOW`          | _(unset)_               | Optional ISO timestamp override for deterministic clock testing                |

---

## 4. Tool Catalogue (19 Tools)

All 19 tools use structured error codes: `INVALID_INPUT`, `NOT_FOUND`, `CONFLICT`, `SANDBOX_NOT_CONFIGURED`, `SANDBOX_FAILED`, `STORE_ERROR`.

### 4.1 Tier 1 — Core Study (`mcp/tools-core.ts`)

`meta` shape: `{ ownerId, storeMode, timezone, today, now }`.

| #   | Tool                   | Scope       | Annotations                                                             | Inputs                                                                                                                                                                                                                                                                   | Outputs                                                                                                                                                                                                           |
| --- | ---------------------- | ----------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `dsa_get_next_step`    | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                            | `{}`                                                                                                                                                                                                                                                                     | `completedCurriculum`, `recommendedAction` (`study_lesson \| solve_problem \| review_or_mock`), `current`, `next`, `upcoming[]`, `nextProblems[]` (≤3), `overall`, `streak`, `dueRevisionsCount`, `meta`, `links` |
| 2   | `dsa_list_phases`      | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                            | `includeTopics?: boolean` (default `false`)                                                                                                                                                                                                                              | `phases[]` (`0..18`, optional `topics[]`), `overall`, `meta`, `links`                                                                                                                                             |
| 3   | `dsa_get_topic_lesson` | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                            | `topic: string` (ID/slug/number e.g. `"7.1"` or fuzzy), `sections?: "all" \| LESSON_SECTION_KEYS[>=1]` (15 keys)                                                                                                                                                         | `topic`, `lesson`, `outline[]` (`key`, `charCount`, `completed`), `sectionBodies?`, `meta`, `links`                                                                                                               |
| 4   | `dsa_search_problems`  | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                            | `query?`, `phaseOrder?` (`1..18`), `difficulty?` (`Easy \| Medium \| Hard`), `pattern?`, `status?` (`unseen \| attempted \| solved_with_help \| solved_clean \| mastered`), `bookmarked?`, `includeFacets?` (`false`), `limit?` (`1..100`, `25`), `offset?` (`>=0`, `0`) | `total`, `limit`, `offset`, `nextOffset`, `items[]`, `facets?`, `meta`, `links`                                                                                                                                   |
| 5   | `dsa_get_problem`      | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                            | `problem: int(1..180) \| string`                                                                                                                                                                                                                                         | `problem` (hints, `keyInsight`, `approachSteps`, `optimalTime`/`Space`, resources), `progress`, `recentAttempts[]` (≤5), `samePatternProblems[]` (≤5), `meta`, `links`                                            |
| 6   | `dsa_update_problem`   | `dsa:write` | `readOnlyHint: false`, `idempotentHint: true`, `destructiveHint: false` | `problem`, `status?`, `solvedAt?` (ISO), `usedHints?`, `personalNotes?` (≤20k), `codeSnippet?` (≤50k), `bookmarked?`, `dryRun?` (`false`), `expectedUpdatedAt?`                                                                                                          | `dryRun`, `applied`, `problem`, `changes[]`, `progress`, `streak`, `updatedAt`, `meta`, `links` (logs attempt on newly solved, updates `dailyActivity`/streak, schedules first revision +24h)                     |

The 15 `LESSON_SECTION_KEYS` for `dsa_get_topic_lesson`: `overview`, `prerequisites`, `whenToUse`, `whenNotToUse`, `coreInvariants`, `visualWalkthrough`, `pythonTemplate`, `templateAnnotations`, `complexityAnalysis`, `variants`, `edgeCases`, `commonMistakes`, `interviewTips`, `practiceBridge`, `summaryTakeaways`.

### 4.2 Tier 1 — Revision, Analytics & Sandbox (`mcp/tools-revision-analytics.ts`)

`meta` shape: `{ storeMode, asOf, timezone }`.

| #   | Tool                     | Scope         | Annotations                                                                                     | Inputs                                                                                                                                                                                                                                                                                     | Outputs                                                                                                                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------ | ------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 7   | `dsa_get_revision_queue` | `dsa:read`    | `readOnlyHint: true`, `idempotentHint: true`                                                    | `bucket?: "all" \| "overdue" \| "due" \| "upcoming" \| "completed"` (`"all"`), `limit?` (`1..100`, `25`)                                                                                                                                                                                   | `counts`, `dueToday[]`, `overdue[]`, `upcoming[]`, `completedCount`, `repeatedlyFailed[]`, `solvedWithHints[]`, `solvedWithoutHints[]`, `links`, `meta`                                                                                                                                                                                                                                                       |
| 8   | `dsa_record_revision`    | `dsa:write`   | `readOnlyHint: false`, `idempotentHint: false`, `destructiveHint: false`                        | `problem`, `outcome: "again" \| "hard" \| "good" \| "easy"`, `durationMinutes?` (`0..480`, `15`), `confidenceScore?` (`1..5`, `3`), `notes?` (≤10k), `dryRun?` (`false`), `expectedUpdatedAt?`                                                                                             | `applied`, `dryRun`, `problemId`, `slug`, `title`, `outcome`, `solvedCountChanged: false`, `changes`, `updatedAt`, `links`, `meta` (SM-2 update)                                                                                                                                                                                                                                                              |
| 9   | `dsa_get_readiness`      | `dsa:read`    | `readOnlyHint: true`, `idempotentHint: true`                                                    | `maxRecommendationsPerWeakArea?: 1..3` (`3`)                                                                                                                                                                                                                                               | `overallScore` (`0–100`), `band` (`early \| building \| interview_ready \| strong`), `breakdown` (5 components), `categories[]` (13), `milestones[]` (7), `weakAreas[]`, `links`, `meta`                                                                                                                                                                                                                      |
| 10  | `dsa_get_timeline`       | `dsa:read`    | `readOnlyHint: true`, `idempotentHint: true`                                                    | `startDate?` (`YYYY-MM-DD`), `totalWeeks?` (`4..52`), `dailyHours?` (`0.5..12`), `studyDaysPerWeek?` (`1..7`), `revisionDaysPerWeek?` (`0..6`), `includeWeeklyBreakdown?` (`false`)                                                                                                        | `status` (`unset \| not_started \| ahead \| on_track \| behind \| complete`), `plannedWeeks`, `curriculumEstimatedWeeks`, `dailyMinutesTarget`, `dailyHours`, `weeklyStudyHours`, `weeklyRevisionHours`, `problemsPerWeek`, `expectedProblemsByNow`, `actualProblemsSolved`, `totalProblems`, `deltaProblems`, `currentWeek`, `estimatedCompletionDate`, `missedTargets`, `weeklyBreakdown?`, `links`, `meta` |
| 11  | `dsa_run_sandbox_tests`  | `dsa:sandbox` | `readOnlyHint: false`, `idempotentHint: false`, `destructiveHint: false`, `openWorldHint: true` | `problem`, `code` (≤51,200 bytes), `language?: "python" \| "javascript" \| "typescript" \| "java" \| "cpp"` (`"python"`), `mode?: "run" \| "submit"` (`"run"`), `recordResult?` (`false`), `usedHint?` (`false`), `durationMinutes?` (`0..480`, `0`), `timeoutMs?` (`1000..15000`, `5000`) | `problemId`, `slug`, `title`, `language`, `mode`, `hasFullSuite`, `passedAll`, `passedCount`, `totalCount`, `runtimeMs`, `timedOut`, `stdout` (≤4k), `stderr` (≤4k), `testResults[]` (fields ≤500 chars), `recorded`, `links`, `meta`                                                                                                                                                                         |

### 4.3 Tier 2 — Planning, Lessons, Mocks, Settings & Backups (`mcp/tools-workflow.ts`)

`meta` shape: `{ storeMode, asOf, timezone }`.

| #   | Tool                         | Scope       | Annotations                                                              | Inputs                                                                                                                                                                                                                                                                                         | Outputs                                                                                                                                                                   |
| --- | ---------------------------- | ----------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12  | `dsa_get_daily_plan`         | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                             | `maxMinutes?` (`10..480`), `maxProblems?` (`1..20`)                                                                                                                                                                                                                                            | `date`, `budget`, `todayProgress`, `dueRevisions[]` (≤5, 10m each), `lesson`, `nextProblems[]`, `links`, `meta`                                                           |
| 13  | `dsa_update_lesson_progress` | `dsa:write` | `readOnlyHint: false`, `idempotentHint: true`, `destructiveHint: false`  | `lessonId`, `action: "visit" \| "toggle_section" \| "set_completed" \| "update_notes"`, `sectionId?`, `completed?`, `notes?` (≤20k), `dryRun?` (`false`), `expectedUpdatedAt?`                                                                                                                 | `applied`, `dryRun`, `lessonId`, `phaseOrder`, `action`, `changes`, `lessonProgress`, `updatedAt`, `links`, `meta`                                                        |
| 14  | `dsa_start_mock_interview`   | `dsa:write` | `readOnlyHint: false`, `idempotentHint: false`, `destructiveHint: false` | `durationMinutes?: 30 \| 45 \| 60` (`45`), `mode?: "random" \| "topic" \| "difficulty" \| "mixed_easy_medium" \| "product_company"` (`"mixed_easy_medium"`), `phaseOrder?` (`1..18`), `difficulty?`, `excludeSolved?` (`false`), `excludeProblemIds?`, `seed?`, `notes?` (≤20k)                | `session`, `problems[]`, `links`, `meta`                                                                                                                                  |
| 15  | `dsa_get_mock_history`       | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                             | `limit?` (`1..50`, `10`), `includeResults?` (`true`)                                                                                                                                                                                                                                           | `summary` (`totalSessions`, `completedSessions`, `averageScore`, `bestScore`), `sessions[]`, `links`, `meta`                                                              |
| 16  | `dsa_get_settings`           | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                             | `{}`                                                                                                                                                                                                                                                                                           | `settings` (`dailyProblemTarget`, `weeklyProblemTarget`, `dailyMinutesTarget`, `targetDate`, `interviewFocus`, `preferredLanguage`, `revisionIntervals`), `links`, `meta` |
| 17  | `dsa_update_settings`        | `dsa:write` | `readOnlyHint: false`, `idempotentHint: true`, `destructiveHint: false`  | `dailyProblemTarget?` (`1..20`), `weeklyProblemTarget?` (`1..100`), `dailyMinutesTarget?` (`15..480`), `targetDate?` (`YYYY-MM-DD \| null`), `interviewFocus?`, `preferredLanguage?`, `revisionIntervals?` (1..12 strictly ascending positive ints), `dryRun?` (`false`), `expectedUpdatedAt?` | `applied`, `dryRun`, `changes[]`, `settings`, `updatedAt`, `links`, `meta`                                                                                                |
| 18  | `dsa_export_backup`          | `dsa:read`  | `readOnlyHint: true`, `idempotentHint: true`                             | `includeCodeSnippets?: boolean` (`true`)                                                                                                                                                                                                                                                       | `backup` (`dsa-tracker-backup` v1), `summary`, `links`, `meta`                                                                                                            |
| 19  | `dsa_import_backup`          | `dsa:write` | `readOnlyHint: false`, `idempotentHint: false`, `destructiveHint: true`  | `backup: unknown`, `dryRun?` (`true`), `confirm?` (`false`)                                                                                                                                                                                                                                    | `applied`, `dryRun`, `requiresConfirm`, `before`, `after`, `undoAvailable`, `undoStackDepth` (max 10), `links`, `meta`                                                    |

### 4.4 Real `InMemoryTransport` Sample Outputs

Captured against a fresh store (`DSA_TIMEZONE=UTC`, `DSA_NOW=2026-12-02T12:00:00.000Z`):

- **`dsa_get_next_step`**:
  `Progress: 0/180 problems (0%), 0/19 lessons | Streak: 0d current (0d best) | Due revisions: 0 | Current: Phase 0.1 — DSA Purpose & Asymptotic Analysis (study_lesson) | Next: Phase 0.2 — Recursion, Iteration & Mutability`
- **`dsa_list_phases`**:
  `Phases: 0/19 complete | Problems: 0/180 (0%)` (`phase0`: `order: 0`, `title: "Programming & DSA Foundations"`, `problemsTotal: 0`)
- **`dsa_get_problem(1)`**:
  `#1 Contains Duplicate (contains-duplicate) [Easy] | Phase 1 | Pattern: Hash Set | Optimal: O(n) / O(n) | Key insight: Insert each element into a hash set and return True the moment x in seen.`
- **`dsa_get_readiness`**:
  `Readiness: 0/100 (early) | Milestones: 0/7 | Weak areas: 13 | Breakdown: Independent 0%, Revision 0%, Coverage 0%, Difficulty 0%, Mock 0%`

---

## 5. Resources (4 Static + 2 Templates)

Defined in `mcp/resources.ts` (`223` total listed resource entries: `4` static + `39` topics + `180` problems):

### Static JSON Resources

- `dsa://curriculum/summary` — All 19 phases, topics, and problem counts.
- `dsa://progress/snapshot` — Overall completion, difficulty breakdown, study streak, and activity counts.
- `dsa://readiness/weak-areas` — Readiness score, band, 5-component breakdown, 13 categories, weak areas, and 7 milestones.
- `dsa://settings` — Study goal settings and active MCP runtime configuration.

### Resource Templates (with `list` & Autocomplete)

- `dsa://topics/{topicId}` — Topic metadata, subtopics, parent phase summary, topic progress, and phase problems.
- `dsa://problems/{problemId}` — Full problem details, current user progress, and `webUrl` by numeric ID (`1..180`) or slug.

---

## 6. Coaching Prompts (4)

Defined in `mcp/prompts.ts`:

- `daily_study_session` (`minutes?`, `topic?`) — Orchestrates `dsa_get_daily_plan` → `dsa_get_next_step` → due revisions → lesson → new problems.
- `review_session` (`limit?`) — Orchestrates `dsa_get_revision_queue` → `dsa_get_problem` → recall check → `dsa_record_revision`.
- `weak_area_drill` (`category?`) — Orchestrates `dsa_get_readiness` → `dsa_get_topic_lesson` → `dsa_search_problems` / `dsa_get_problem` → `dsa_update_problem`.
- `mock_interview_coach` (`mode?`, `durationMinutes?`) — Orchestrates `dsa_get_settings` + `dsa_get_mock_history` → `dsa_start_mock_interview` → `dsa_get_problem` → `dsa_run_sandbox_tests` → debrief.

All prompts enforce strict coaching rules: ask for the user's attempt first, provide progressive hints before solutions, record `usedHints: true` (`solved_with_help`) honestly, and never mark a problem solved or lesson completed without explicit user confirmation.

---

## 7. E2B Sandboxed Code Execution

`dsa_run_sandbox_tests` delegates to `lib/dsa/sandbox-runner.ts` (`@e2b/code-interpreter`):

- **Languages**: `python`, `javascript`, `typescript`, `java` (`javac` + `java`), `cpp` (`g++ -std=c++17 -O2`).
- **Limits**:
  - Code payload: `<= 51,200` bytes (`50KB`)
  - Timeout: default `SANDBOX_TIMEOUT_MS = 5000`, configurable `1000..15000ms`
  - Output truncation: `stdout` and `stderr` capped at `4,000` chars; `testResults[]` string fields capped at `500` chars
- **Side effects**: `recordResult` defaults to `false` (no progress mutation unless explicitly requested).
- **Missing key**: Without `E2B_API_KEY`, the runner throws `SandboxConfigError` (`SANDBOX_NOT_CONFIGURED`).

---

## 8. Client Setup Configs (Per-OS Paths)

For **stdio**, build first (`npm run mcp:build` → `dist/mcp/dsa-server.js`) or run via `npx -y tsx`. Replace `<REPO_PATH>` and `<YOUR_E2B_API_KEY>`. Leave `DATABASE_URL` empty to use local JSON persistence.

### Hosted Remote Config (Any OS)

**OpenCode (V2 OAuth 2.1)**:

```jsonc
{
  "mcp": {
    "servers": {
      "dsa": {
        "type": "remote",
        "url": "https://<your-domain>/api/mcp",
      },
    },
  },
}
```

**Generic PAT Client (`Authorization: Bearer dsa_pat_...`)**:

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "url": "https://<your-domain>/api/mcp",
      "headers": {
        "Authorization": "Bearer dsa_pat_<YOUR_TOKEN>"
      }
    }
  }
}
```

### 1. Claude Desktop

- **macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
- **Windows**: `%APPDATA%\Claude\claude_desktop_config.json`
- **Linux**: `~/.config/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["<REPO_PATH>/dist/mcp/dsa-server.js"],
      "env": {
        "DSA_OWNER_ID": "guest-local",
        "DSA_TIMEZONE": "UTC",
        "DSA_WEB_BASE_URL": "http://localhost:3000",
        "DSA_STORE_PATH": "",
        "DATABASE_URL": "",
        "E2B_API_KEY": "<YOUR_E2B_API_KEY>"
      }
    }
  }
}
```

### 2. Cursor

- **Project**: `.cursor/mcp.json` (any OS)
- **Global**: `~/.cursor/mcp.json` (macOS/Linux) or `%USERPROFILE%\.cursor\mcp.json` (Windows)

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["<REPO_PATH>/dist/mcp/dsa-server.js"],
      "env": {
        "DSA_OWNER_ID": "guest-local",
        "DSA_TIMEZONE": "UTC",
        "DSA_WEB_BASE_URL": "http://localhost:3000",
        "DSA_STORE_PATH": "",
        "DATABASE_URL": "",
        "E2B_API_KEY": "<YOUR_E2B_API_KEY>"
      }
    }
  }
}
```

### 3. VS Code

- **Workspace**: `.vscode/mcp.json` (any OS)
- **User**: `~/Library/Application Support/Code/User/mcp.json` (macOS), `%APPDATA%\Code\User\mcp.json` (Windows), `~/.config/Code/User/mcp.json` (Linux)

```json
{
  "servers": {
    "dsa-tracker": {
      "type": "stdio",
      "command": "node",
      "args": ["<REPO_PATH>/dist/mcp/dsa-server.js"],
      "env": {
        "DSA_OWNER_ID": "guest-local",
        "DSA_TIMEZONE": "UTC",
        "DSA_WEB_BASE_URL": "http://localhost:3000",
        "DSA_STORE_PATH": "",
        "DATABASE_URL": "",
        "E2B_API_KEY": "<YOUR_E2B_API_KEY>"
      }
    }
  }
}
```

### 4. OpenCode (Stdio)

- **Project**: `opencode.json` (any OS)
- **Global**: `~/.config/opencode/opencode.json` (macOS/Linux) or `%USERPROFILE%\.config\opencode\opencode.json` (Windows)

```json
{
  "mcp": {
    "dsa-tracker": {
      "type": "local",
      "command": ["node", "<REPO_PATH>/dist/mcp/dsa-server.js"],
      "environment": {
        "DSA_OWNER_ID": "guest-local",
        "DSA_TIMEZONE": "UTC",
        "DSA_WEB_BASE_URL": "http://localhost:3000",
        "DSA_STORE_PATH": "",
        "DATABASE_URL": "",
        "E2B_API_KEY": "<YOUR_E2B_API_KEY>"
      }
    }
  }
}
```

### 5. Antigravity

- **macOS / Linux**: `~/.gemini/antigravity/mcp_config.json`
- **Windows**: `%USERPROFILE%\.gemini\antigravity\mcp_config.json`

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["<REPO_PATH>/dist/mcp/dsa-server.js"],
      "env": {
        "DSA_OWNER_ID": "guest-local",
        "DSA_TIMEZONE": "UTC",
        "DSA_WEB_BASE_URL": "http://localhost:3000",
        "DSA_STORE_PATH": "",
        "DATABASE_URL": "",
        "E2B_API_KEY": "<YOUR_E2B_API_KEY>"
      }
    }
  }
}
```

> **Dev mode without building**: Replace `"command": "node"` and `"args": ["<REPO_PATH>/dist/mcp/dsa-server.js"]` with `"command": "npx"` and `"args": ["-y", "tsx", "<REPO_PATH>/mcp/dsa-server.ts"]` (or `["npx", "-y", "tsx", "<REPO_PATH>/mcp/dsa-server.ts"]` in OpenCode).

---

## 9. Security & Audit

- **Token hashing**: Access tokens (`dsa_at_*`), refresh tokens (`dsa_rt_*`), and PATs (`dsa_pat_*`) are hashed before storage in `mcp_tokens`; raw secrets are shown once at creation.
- **PKCE & Redirect URI validation**: `/api/mcp/oauth/register` restricts redirect URIs to `https://` or loopback `http://`, and `/oauth/authorize` enforces PKCE `S256`.
- **Refresh token reuse detection**: Reusing a rotated `dsa_rt_*` revokes the entire token family.
- **Scope guard & audit log**: `applyHostedGuards` in `mcp/dsa-server.ts` enforces `requiredScopeForTool(name)` and logs every hosted tool invocation (user, client, tool, `ok`, `durationMs`) to `mcp_audit_log`.
- **Destructive write protection**: `dsa_import_backup` defaults to `dryRun: true`, requires `dryRun: false` + `confirm: true` to apply, and pushes the prior snapshot onto a 10-slot undo stack.
- **Optimistic concurrency**: Mutating tools accept `expectedUpdatedAt` to reject stale writes with `CONFLICT`.

---

## 10. Troubleshooting

| Symptom                                             | Cause & Fix                                                                                                                                                                 |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `503 database_unavailable` on `/api/mcp`            | Hosted `/api/mcp` requires `DATABASE_URL`. Set `DATABASE_URL` or use local stdio mode.                                                                                      |
| `SANDBOX_NOT_CONFIGURED` on `dsa_run_sandbox_tests` | `E2B_API_KEY` is unset. Add `E2B_API_KEY` to `.env.local` or client `env`.                                                                                                  |
| Stdio client fails to parse JSON-RPC                | Ensure `mcp/runtime.ts` is imported first and no custom `console.log` writes to `stdout` before bootstrap.                                                                  |
| `CONFLICT` on mutating tool                         | Another process updated the snapshot. Re-read via `dsa_get_problem` / `dsa_get_settings` and retry with the new `updatedAt`.                                                |
| `"server-only"` runtime crash in Node               | Never import `lib/owner.ts`, `lib/user-local-store.ts`, `lib/dsa/server.ts`, or `lib/dsa/sandbox.ts` from `mcp/`. Use `lib/dsa/service.ts` and `lib/dsa/sandbox-runner.ts`. |

---

## 11. Known Mismatches & Planned Items

- **`toolError` + `outputSchema` SDK mismatch**: Calling `dsa_run_sandbox_tests` without `E2B_API_KEY` currently triggers `McpError -32602` (`Structured content does not match the tool's output schema`) because `toolError()` emits `structuredContent: { error: ... }` while all 19 tools register strict `outputSchema`s.
- **Inconsistent `meta` & `links.problem` across tool modules**: `mcp/tools-core.ts` returns `meta: { ownerId, storeMode, timezone, today, now }` and `links.problem: "/dsa/practice?problem=<id>"`, whereas `mcp/tools-revision-analytics.ts` and `mcp/tools-workflow.ts` return `meta: { storeMode, asOf, timezone }` and `links.problem: "/dsa/problems/<slug>"`.
- **Language enum mismatch**: `studyGoalSettingsSchema.preferredLanguage` allows `python | typescript | cpp | java | go`, whereas `sandboxLanguageSchema` allows `python | javascript | typescript | java | cpp`.
- **Planned sandbox languages**: Go and Rust support for sandbox mock interviews exists on an unmerged branch (`c543c0c`) and is not yet integrated into `main`.
