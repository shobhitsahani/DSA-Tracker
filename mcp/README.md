# DSA Tracker MCP Server

Stdio [Model Context Protocol (MCP)](https://modelcontextprotocol.io) server exposing the 19-phase, 180-problem DSA Tracker curriculum, progress tracking, SM-2 spaced repetition, interview readiness analytics, timeline pacing, E2B sandboxed test execution, and mock interview workflows.

---

## Quick Start

### 1. Build (Recommended for Clients)

```bash
npm run mcp:build
```

Compiled entrypoint: `dist/mcp/dsa-server.js`

### 2. Dev Mode (No Build Step)

```bash
npx tsx mcp/dsa-server.ts
```

> **Stdio safety:** `mcp/runtime.ts` redirects `console.log`, `console.info`, and `console.debug` to `stderr` and loads `.env` / `.env.local` with `quiet: true` so `stdout` carries only JSON-RPC frames.

---

## Hosted Server (No Clone Required)

The web app also exposes a remote MCP endpoint:

```
https://<your-domain>/api/mcp
```

1. Paste the URL into a client that supports remote MCP.
2. Sign in with the same magic-link account you use on the site.
3. Approve the requested scopes.

The client discovers OAuth metadata automatically, so there is no build step and
no environment variable on the user's machine. Progress is scoped to the signed-in
user, not to `DSA_OWNER_ID`.

Clients without OAuth support can create a personal access token at
`/settings/mcp` and send it as `Authorization: Bearer dsa_pat_...`.

**OpenCode (V2 config):**

```jsonc
{
  "mcp": {
    "servers": {
      "dsa": { "type": "remote", "url": "https://<your-domain>/api/mcp" },
    },
  },
}
```

**Token-based client (generic):**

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

---

## Environment Variables

| Variable           | Default                 | Description                                                                                                           |
| ------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `DSA_STORE_PATH`   | _(unset)_               | Optional path to a flat `DSASnapshot` JSON file (enables `local-override` mode when `DATABASE_URL` is unset).         |
| `DATABASE_URL`     | _(unset)_               | PostgreSQL connection string (enables `postgres` mode with `pg_advisory_xact_lock`).                                  |
| `E2B_API_KEY`      | _(unset)_               | Server-side E2B API key required by `dsa_run_sandbox_tests`. If unset, sandbox calls return `SANDBOX_NOT_CONFIGURED`. |
| `DSA_TIMEZONE`     | System timezone         | IANA timezone (e.g. `Asia/Kolkata`, `America/Los_Angeles`) used for daily activity keys and revision buckets.         |
| `DSA_OWNER_ID`     | `guest-local`           | User/owner scope for all reads and writes (MCP has no HTTP cookies).                                                  |
| `DSA_WEB_BASE_URL` | `http://localhost:3000` | Base URL used to build clickable `links` in tool and resource responses.                                              |

---

## Store Modes & Concurrency

`getStoreMode()` in `mcp/runtime.ts` selects persistence in this order:

1. **`postgres`** — `DATABASE_URL` is set. Reads/writes run inside `db.transaction(...)` with `pg_advisory_xact_lock` keyed on `ownerId`. Falls back to local JSON only on database connection/unavailability errors.
2. **`local-override`** — `DATABASE_URL` is unset and `DSA_STORE_PATH` is set. Reads/writes a flat `DSASnapshot` JSON file at `DSA_STORE_PATH`.
3. **`local-user`** — Default when neither is set. Reads/writes `.data/users/<safeOwnerId>.json` (stored under `.dsa` key, defaulting to `.data/users/guest-local.json`).

Local JSON writes use an atomic `.lock` file mutex (`O_CREAT | O_EXCL` with stale-lock recovery) and `expectedUpdatedAt` conflict detection so concurrent Next.js and MCP server processes do not clobber each other.

---

## Guest-Progress Backup Bridge Workflow

If you started studying in the browser as a guest or want to sync between environments:

1. **Export from source**:
   - In the Web UI (`http://localhost:3000`), export your DSA backup JSON, **or**
   - In MCP, call `dsa_export_backup` to retrieve the `DSABackupFile` payload.
2. **Preview import (safe dry-run)**:
   - Call `dsa_import_backup` with the backup payload (`dryRun` defaults to `true`). Inspect the diff summary before mutating state.
3. **Apply import**:
   - Call `dsa_import_backup` with `dryRun: false` and `confirm: true`. The service snapshots current state before applying so changes can be undone if needed.
4. **Shared live store (optional)**:
   - Point both Next.js (`.env.local`) and the MCP client config at the same `DATABASE_URL` + `DSA_OWNER_ID` (or `DSA_STORE_PATH`).

---

## Tool Catalogue (19 Tools)

### Tier 1 — Core Study, Revision, Analytics & Sandbox (1–11)

| #   | Tool                     | Mode       | Description                                                                                                                                                                                                      |
| --- | ------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `dsa_get_next_step`      | Read-only  | Derives Current, Next, and Upcoming topics/lessons/problems from `lib/dsa/progress.ts`.                                                                                                                          |
| 2   | `dsa_list_phases`        | Read-only  | Lists all 19 phases (`0..18`) with topic counts, problem counts, and completion percentages.                                                                                                                     |
| 3   | `dsa_get_topic_lesson`   | Read-only  | Returns a phase/topic lesson outline with section char counts; returns full bodies only for requested `sections` or `"all"`.                                                                                     |
| 4   | `dsa_search_problems`    | Read-only  | Filters problems by phase, difficulty, status, pattern substring, query, and bookmark with pagination (`limit`, `offset`, `nextOffset`, `includeFacets`).                                                        |
| 5   | `dsa_get_problem`        | Read-only  | Returns full problem metadata, user progress, and up to 5 related/same-pattern problems.                                                                                                                         |
| 6   | `dsa_update_problem`     | Mutating   | Logs an attempt or updates status, `usedHints`, notes, bookmark, or `codeSnippet` (≤50KB). Supports `dryRun`, updates `dailyActivity`/streak, and schedules first revision on solve.                             |
| 7   | `dsa_get_revision_queue` | Read-only  | Returns `dueToday`, `overdue`, `upcoming`, `completedCount`, `repeatedlyFailed`, `solvedWithHints`, and `solvedWithoutHints`.                                                                                    |
| 8   | `dsa_record_revision`    | Mutating   | Records a spaced-repetition outcome (`again \| hard \| good \| easy`) and confidence (`1..5`), updating SM-2 schedule without altering solved count. Supports `dryRun`.                                          |
| 9   | `dsa_get_readiness`      | Read-only  | Computes 0–100 interview readiness score, band (`early \| building \| interview_ready \| strong`), 5 weighted components, 13 categories, 7 milestones, and weak areas with up to 3 recommended problems each.    |
| 10  | `dsa_get_timeline`       | Read-only  | Compares `plannedWeeks` vs curriculum estimated weeks, daily study time, pacing delta, missed targets, and estimated completion date.                                                                            |
| 11  | `dsa_run_sandbox_tests`  | Open-world | Executes code (≤50KB) against problem test cases in E2B (`python`, `javascript`, `typescript`, `java`, `cpp`). Returns `SANDBOX_NOT_CONFIGURED` if `E2B_API_KEY` is missing; `recordResult` defaults to `false`. |

### Tier 2 — Daily Planning, Lessons, Mock Interviews, Settings & Backups (12–19)

| #   | Tool                         | Mode      | Description                                                                                                                                                                          |
| --- | ---------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 12  | `dsa_get_daily_plan`         | Read-only | Builds a time-boxed study plan sized to daily minutes/problem targets: due revisions → current lesson → next unsolved problems.                                                      |
| 13  | `dsa_update_lesson_progress` | Mutating  | Marks lesson sections visited/completed or updates lesson notes. Supports `dryRun`.                                                                                                  |
| 14  | `dsa_start_mock_interview`   | Mutating  | Starts a timed mock interview (`30 \| 45 \| 60` min) in `random`, `topic`, `difficulty`, `mixed_easy_medium`, or `product_company` mode.                                             |
| 15  | `dsa_get_mock_history`       | Read-only | Lists past mock interview sessions, scores, and problem outcomes.                                                                                                                    |
| 16  | `dsa_get_settings`           | Read-only | Returns current study goals (`dailyProblemTarget`, `weeklyProblemTarget`, `dailyMinutesTarget`, `targetDate`, `interviewFocus`, `preferredLanguage`) and spaced-repetition settings. |
| 17  | `dsa_update_settings`        | Mutating  | Updates study goals and validates ascending positive integer spaced-repetition intervals. Supports `dryRun`.                                                                         |
| 18  | `dsa_export_backup`          | Read-only | Exports the owner's full `DSABackupFile` JSON snapshot.                                                                                                                              |
| 19  | `dsa_import_backup`          | Mutating  | Validates and imports a `DSABackupFile`. Defaults to `dryRun: true`; requires `dryRun: false` and `confirm: true` to apply.                                                          |

---

## Resources

### Static Read-Only JSON Resources

- `dsa://curriculum/summary` — All 19 phases, topics, and problem counts.
- `dsa://progress/snapshot` — Overall completion, difficulty breakdown, study streak, and activity counts.
- `dsa://readiness/weak-areas` — Readiness score, band, 5-component breakdown, 13 categories, weak areas, and 7 milestones.
- `dsa://settings` — Study goal settings and active MCP runtime configuration.

### Resource Templates

- `dsa://topics/{topicId}` — Topic metadata, subtopics, parent phase summary, topic progress, and phase problems (supports listing & completion).
- `dsa://problems/{problemId}` — Full problem details, current user progress, and web link by numeric ID (`1..180`) or slug (supports listing & completion).

---

## Coaching Prompts

- `daily_study_session` — Orchestrates `dsa_get_daily_plan` → `dsa_get_next_step` → due revisions → lesson → new problems.
- `review_session` — Orchestrates `dsa_get_revision_queue` → `dsa_get_problem` → recall check → `dsa_record_revision`.
- `weak_area_drill` — Orchestrates `dsa_get_readiness` → `dsa_get_topic_lesson` → `dsa_search_problems` / `dsa_get_problem` → `dsa_update_problem`.
- `mock_interview_coach` — Orchestrates `dsa_get_settings` + `dsa_get_mock_history` → `dsa_start_mock_interview` → `dsa_get_problem` → `dsa_run_sandbox_tests` → post-session debrief.

All prompts enforce strict coaching rules: ask for the user's attempt first, give progressive hints before solutions, log `usedHints: true` (`solved_with_help`) honestly, and never mark a problem solved or lesson completed without explicit user confirmation.

---

## Client Setup Configs

Replace `<YOUR_...>` placeholders before pasting. Leave `DATABASE_URL` empty/omitted to use local JSON persistence.

### 1. Claude Desktop (`claude_desktop_config.json`)

**Production (compiled `node`):**

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["C:\\projects\\DSA-Tracker\\dist\\mcp\\dsa-server.js"],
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

**Dev (`tsx`):**

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "npx",
      "args": ["-y", "tsx", "C:\\projects\\DSA-Tracker\\mcp\\dsa-server.ts"],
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

### 2. Cursor (`.cursor/mcp.json`)

**Production (compiled `node`):**

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["C:\\projects\\DSA-Tracker\\dist\\mcp\\dsa-server.js"],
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

**Dev (`tsx`):**

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "npx",
      "args": ["-y", "tsx", "C:\\projects\\DSA-Tracker\\mcp\\dsa-server.ts"],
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

### 3. VS Code (`.vscode/mcp.json`)

**Production (compiled `node`):**

```json
{
  "servers": {
    "dsa-tracker": {
      "type": "stdio",
      "command": "node",
      "args": ["C:\\projects\\DSA-Tracker\\dist\\mcp\\dsa-server.js"],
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

**Dev (`tsx`):**

```json
{
  "servers": {
    "dsa-tracker": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "tsx", "C:\\projects\\DSA-Tracker\\mcp\\dsa-server.ts"],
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

### 4. Antigravity (`mcp_config.json`)

**Production (compiled `node`):**

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "node",
      "args": ["C:\\projects\\DSA-Tracker\\dist\\mcp\\dsa-server.js"],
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

**Dev (`tsx`):**

```json
{
  "mcpServers": {
    "dsa-tracker": {
      "command": "npx",
      "args": ["-y", "tsx", "C:\\projects\\DSA-Tracker\\mcp\\dsa-server.ts"],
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
