# DSA Tracker MCP Server — Architecture Recon & Design

## Branch & Codebase Baseline

- Branched `feat/dsa-mcp-server` from `main` (`a243f02`).
- `lib/dsa/sandbox.ts` and `lib/dsa/sandbox-tests.ts` are already present on `main` (5 sandbox languages: `python`, `javascript`, `typescript`, `java`, `cpp`).
- `sandbox-mock-interview` has one additional unmerged commit (`c543c0c feat(e2b): add Go and Rust language support to sandbox mock interviews`) which was not merged into `main`.

---

## (a) Exact Enums & Derived Flags

### Zod Enums (`types/dsa.ts` & `content/dsa/schema.ts`)

| Schema                                      | Exact Values                                                                    | File                    |
| ------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------- |
| `problemStatusSchema`                       | `"unseen" \| "attempted" \| "solved_with_help" \| "solved_clean" \| "mastered"` | `types/dsa.ts`          |
| `revisionOutcomeSchema`                     | `"again" \| "hard" \| "good" \| "easy"`                                         | `types/dsa.ts`          |
| `dsaDifficultySchema`                       | `"Easy" \| "Medium" \| "Hard"` (TitleCase)                                      | `content/dsa/schema.ts` |
| `sandboxLanguageSchema`                     | `"python" \| "javascript" \| "typescript" \| "java" \| "cpp"`                   | `types/dsa.ts`          |
| `studyGoalSettingsSchema.preferredLanguage` | `"python" \| "typescript" \| "cpp" \| "java" \| "go"`                           | `types/dsa.ts`          |
| `studyGoalSettingsSchema.interviewFocus`    | `"general" \| "faang" \| "startup" \| "competitive"`                            | `types/dsa.ts`          |
| `sandboxExecuteModeSchema`                  | `"run" \| "submit"`                                                             | `types/dsa.ts`          |

### Domain Union Types (`lib/dsa/*`)

| Type                         | Exact Values                                                                      | File                        |
| ---------------------------- | --------------------------------------------------------------------------------- | --------------------------- |
| `RevisionBucket`             | `"overdue" \| "due" \| "upcoming" \| "completed"`                                 | `lib/dsa/revision.ts`       |
| `DSAReadinessReport["band"]` | `"early" \| "building" \| "interview_ready" \| "strong"`                          | `lib/dsa/readiness.ts`      |
| `DSATimelineStatus`          | `"unset" \| "not_started" \| "ahead" \| "on_track" \| "behind" \| "complete"`     | `lib/dsa/timeline.ts`       |
| `MockInterviewDuration`      | `30 \| 45 \| 60`                                                                  | `lib/dsa/mock-interview.ts` |
| `MockInterviewMode`          | `"random" \| "topic" \| "difficulty" \| "mixed_easy_medium" \| "product_company"` | `lib/dsa/mock-interview.ts` |

### Derived Flags (`lib/dsa/progress.ts`)

- `isProblemSolved(status)`: `status === "solved_with_help" || status === "solved_clean" || status === "mastered"`
- `isIndependentSolve(status)`: `status === "solved_clean" || status === "mastered"`
- `isLessonCompleted(snapshot, lessonId)`: `snapshot.lessons[lessonId]?.completed === true`
- `isActiveDay(entry)`: `problemsSolved > 0 || problemsAttempted > 0 || revisionsCompleted > 0 || lessonsCompleted > 0 || minutesStudied > 0`
- Phase progress (`calculatePhaseProgress`): `0` problems -> `lessonCompleted ? 100 : 0`; otherwise `0.8 * (solved / total) + 0.2 * (lessonCompleted ? 1 : 0)` * 100.

---

## (b) Persistence Layers

### 1. Browser (`store/dsa-store.tsx`)

- Zustand store (`createDSAStore`) hydrated from SSR `DSASnapshot`.
- Mutations require authentication (`authGate.isAuthenticated`), send HTTP requests to `/api/dsa/*` via `apiRequest`, and maintain an in-memory `undoStack` (max 10 snapshots).

### 2. Local JSON Store (`lib/dsa/local-store.ts` + `lib/user-local-store.ts`)

- Path resolution (`getDefaultDSAStorePath(ownerId?)`):
  1. `process.env.DSA_STORE_PATH?.trim()` -> flat `DSASnapshot` JSON file (not sharded).
  2. Else if `ownerId` provided -> `.data/users/<safeId>.json` (sharded: snapshot stored under `.dsa` key).
  3. Else -> `.data/dsa-store.json` (flat `DSASnapshot`).
- Existing concurrency: `enqueueForStorePath` serializes within one Node process; `writeJsonFileAtomicUnsafe` writes a `.tmp-<pid>-<uuid>` file and renames.
- **Cross-process gap**: `enqueueForStorePath` does not protect against concurrent writes from separate processes (e.g., Next.js server + MCP server). `lib/dsa/service.ts` adds an atomic `.lock` file mutex (via `O_CREAT | O_EXCL` with stale-lock recovery) and `updatedAt` conflict detection.

### 3. Postgres (`db/index.ts` + `db/schema.ts`)

- 7 normalized tables scoped by `ownerId`:
  - `dsa_user_problem_progress` (PK: `ownerId, problemId`)
  - `dsa_problem_attempts` (PK: `id`)
  - `dsa_revision_attempts` (PK: `id`)
  - `dsa_lesson_progress` (PK: `ownerId, lessonId`)
  - `dsa_daily_activity` (PK: `ownerId, date`)
  - `dsa_study_goals` (PK: `ownerId`)
  - `dsa_mock_interviews` (PK: `id`)
- Dual-mode (`withDSADualMode`): uses Postgres when `DATABASE_URL` is configured, falling back to local JSON store **only** on `isDatabaseUnavailableError(error)`.
- **Transaction gap**: `lib/dsa/server.ts` previously read `getDSASnapshotFromDb` outside a transaction and wrote inside `db.transaction`. `lib/dsa/service.ts` executes the read-modify-write inside `db.transaction(...)` using `pg_advisory_xact_lock` keyed on `ownerId` to prevent lost updates.

---

## (c) `owner.ts` & `DSA_OWNER_ID`

- `lib/owner.ts` defines `GUEST_OWNER_ID = "guest-local"` and `getOwnerId()` (marked `"server-only"`).
- `lib/auth/session.ts` uses `next/headers` `cookies()` (`dsa_session` cookie) for `getSession()` and `requireOwnerId()`.
- An MCP server runs over stdio without HTTP cookies, so it cannot use `getSession()` or `requireOwnerId()`.
- `lib/dsa/service.ts` is completely Next-free and `"server-only"`-free:
  - Accepts an explicit `ownerId?: string` on every read/write/mutation function.
  - Resolves `ownerId ?? process.env.DSA_OWNER_ID?.trim() || GUEST_OWNER_ID`.
- `lib/dsa/server.ts` remains a thin `"server-only"` wrapper for Next.js routes/RSCs that resolves `ownerId` from `getSession()` / `requireOwnerId()` and delegates to `lib/dsa/service.ts`.

---

## (d) Existing Domain Functions & Gaps

| Capability                                 | Existing Function(s)                                                                                                             | Notes                                                                                                                                |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Overall / Phase / Topic / Problem Progress | `calculateOverallProgress`, `calculatePhaseProgress`, `calculateTopicProgress`, `calculateProblemProgress`, `getProblemProgress` | `lib/dsa/progress.ts`                                                                                                                |
| Streaks & Heatmap                          | `calculateDSAStreak`, `buildDSAHeatmap`, `upsertDailyActivity`, `localDayKey`                                                    | `lib/dsa/progress.ts`                                                                                                                |
| Readiness & Weak Areas                     | `calculateDSAReadiness`, `DSA_READINESS_CATEGORIES`                                                                              | `lib/dsa/readiness.ts` (13 categories, 7 milestones, 5-part weighted score)                                                          |
| Revision Buckets & SM-2                    | `buildRevisionQueue`, `classifyRevisionBucket`, `computeNextRevisionSchedule`, `applyRevisionAttempt`                            | `lib/dsa/revision.ts` (`DEFAULT_REVISION_INTERVALS = [1, 3, 7, 14, 30]`)                                                             |
| Timeline Pacing                            | `buildDSATimeline`, `DEFAULT_DSA_TIMELINE_CONFIG`                                                                                | `lib/dsa/timeline.ts` (16w baseline, 2h/d, 6 study days/wk)                                                                          |
| Mock Interviews                            | `selectMockInterviewQuestions`, `normalizeMockInterviewResult`, `evaluateMockInterviewSession`                                   | `lib/dsa/mock-interview.ts`                                                                                                          |
| **Current / Next / Upcoming**              | **None**                                                                                                                         | Not yet implemented; MCP layer will derive from `dsaCurriculum.phases` + `calculatePhaseProgress` (first incomplete lesson/problem). |

### Prompt-vs-Code Deviations & Runtime Constraints

1. `"server-only"` throws in plain Node.js (`node_modules/server-only/index.js` throws unconditionally unless `react-server` export condition is active). `lib/user-local-store.ts`, `lib/owner.ts`, `lib/dsa/server.ts`, and `lib/dsa/sandbox.ts` import `"server-only"`. Next-free modules (`lib/dsa/service.ts`, `lib/dsa/local-store.ts`, and `mcp/runtime.ts`) must not import `"server-only"` directly or transitively.
2. `studyGoalSettingsSchema.preferredLanguage` allows `"go"` (no `"javascript"`), whereas `sandboxLanguageSchema` allows `"javascript"` (no `"go"`).
3. `db/index.ts` imports `"dotenv/config"` at top level, which may write to `stdout` if dotenv logs; `mcp/runtime.ts` must redirect `console.log`/`console.info`/`console.debug` to `console.error` and load dotenv with `quiet: true` **before** importing `db` or `service.ts` so stdio JSON-RPC is never corrupted.
