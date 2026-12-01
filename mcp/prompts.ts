import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const COACHING_RULES = [
  "Coaching Rules (strictly enforce):",
  "1. Ask for the user's attempt, intuition, or approach BEFORE giving any hints or solutions.",
  "2. Give progressive hints before revealing the full solution or keyInsight.",
  "3. Log attempts honestly: if hints were provided, set usedHints: true (status solved_with_help, not solved_clean); if unsolved, log as attempted.",
  "4. NEVER mark a problem as solved or a lesson as completed without explicit user confirmation.",
  "5. When updating progress, respect dryRun previews if the user wants to review changes first.",
].join("\n");

/**
 * Registers workflow coaching prompts for the DSA Tracker MCP server.
 */
export function registerDSAPrompts(server: McpServer): void {
  server.registerPrompt(
    "daily_study_session",
    {
      title: "Daily DSA Study Session",
      description:
        "Guided daily study workflow: due revisions first, then current lesson, then next unsolved problem.",
      argsSchema: {
        minutes: z
          .string()
          .optional()
          .describe("Available study minutes for today (e.g. '60')."),
        topic: z
          .string()
          .optional()
          .describe("Optional topic ID, number, or title to focus on."),
      },
    },
    ({ minutes, topic }) => {
      const timeNote = minutes
        ? `Target session length: ${minutes} minutes.`
        : "Use the user's configured daily target from settings.";
      const topicNote = topic
        ? `User requested focus on topic: "${topic}".`
        : "Follow the curriculum's Current/Next step unless the user specifies otherwise.";

      return {
        description: "Daily DSA study session coaching prompt",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Run a structured daily DSA study session.",
                timeNote,
                topicNote,
                "",
                "Tool Call Order:",
                "1. Call `dsa_get_daily_plan` (pass `minutes` if specified) and `dsa_get_next_step` to see today's prioritized plan.",
                "2. If spaced-repetition revisions are due, review them first: fetch problem context with `dsa_get_problem`, quiz the user on pattern/invariant/complexity before showing hints, and log with `dsa_record_revision` after confirmation.",
                "3. If a lesson is recommended (or requested), call `dsa_get_topic_lesson` (outline first, then specific sections) to walk through core invariants and common mistakes. Only call `dsa_update_lesson_progress` after the user confirms completion.",
                "4. For new practice problems, call `dsa_get_problem` (do NOT reveal `hints`, `keyInsight`, or `approachSteps` immediately). If the user writes code and E2B is configured, test it with `dsa_run_sandbox_tests`.",
                "5. Log the outcome with `dsa_update_problem` only after explicit user confirmation.",
                "",
                COACHING_RULES,
              ].join("\n"),
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "review_session",
    {
      title: "Spaced Repetition Review Session",
      description:
        "Focused spaced-repetition session clearing overdue and due-today problems.",
      argsSchema: {
        limit: z
          .string()
          .optional()
          .describe("Maximum number of due problems to review in this session."),
      },
    },
    ({ limit }) => {
      const limitNote = limit
        ? `Review up to ${limit} problems this session.`
        : "Work through overdue problems first, then due-today problems.";

      return {
        description: "Spaced-repetition review session coaching prompt",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Run a spaced-repetition DSA review session.",
                limitNote,
                "",
                "Tool Call Order:",
                "1. Call `dsa_get_revision_queue` to inspect `overdue`, `dueToday`, and `repeatedlyFailed` items.",
                "2. Select the highest-priority problem (overdue -> repeatedlyFailed -> dueToday) and call `dsa_get_problem`.",
                "3. Present the problem title, difficulty, and link WITHOUT revealing `keyInsight`, `approachSteps`, or `hints`. Ask the user to recall the pattern, core invariant, and optimal time/space complexity.",
                "4. If the user wants to code it and E2B is available, verify their solution with `dsa_run_sandbox_tests`.",
                "5. Ask the user to confirm their recall outcome (`again`, `hard`, `good`, or `easy`) and confidence (1-5), then call `dsa_record_revision`.",
                "",
                COACHING_RULES,
              ].join("\n"),
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "weak_area_drill",
    {
      title: "Weak Area Drill",
      description:
        "Diagnose weakest interview readiness categories, review the underlying pattern, and drill targeted problems.",
      argsSchema: {
        category: z
          .string()
          .optional()
          .describe("Optional readiness category ID or label to drill."),
      },
    },
    ({ category }) => {
      const categoryNote = category
        ? `Focus on category: "${category}" (verify against readiness report).`
        : "Pick the lowest-scoring weak area from the readiness report.";

      return {
        description: "Weak area diagnostic and targeted drill prompt",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Run a targeted weak-area DSA drill.",
                categoryNote,
                "",
                "Tool Call Order:",
                "1. Call `dsa_get_readiness` to inspect the 13 categories, weak areas, and recommended drill problems.",
                "2. Call `dsa_get_topic_lesson` for the weak area's phase/topic to review `whenToUse`, `coreInvariants`, and `commonMistakes`.",
                "3. Use `dsa_search_problems` (or the recommended problems from `dsa_get_readiness`) and `dsa_get_problem` to present a drill problem.",
                "4. Guide the user through their attempt first, run `dsa_run_sandbox_tests` if they submit code, and log the result with `dsa_update_problem` once confirmed.",
                "",
                COACHING_RULES,
              ].join("\n"),
            },
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "mock_interview_coach",
    {
      title: "Mock Interview Coach",
      description:
        "Timed mock interview simulation with realistic interviewer feedback and honest post-session scoring.",
      argsSchema: {
        mode: z
          .string()
          .optional()
          .describe(
            "Mock mode: random | topic | difficulty | mixed_easy_medium | product_company.",
          ),
        durationMinutes: z
          .string()
          .optional()
          .describe("Interview duration in minutes: 30 | 45 | 60."),
      },
    },
    ({ mode, durationMinutes }) => {
      const configNote = [
        mode ? `Requested mode: ${mode}.` : null,
        durationMinutes ? `Requested duration: ${durationMinutes} minutes.` : null,
      ]
        .filter(Boolean)
        .join(" ");

      return {
        description: "Mock interview simulation coaching prompt",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                "Conduct a realistic timed DSA mock interview.",
                configNote || "Check user settings for preferred language and interview focus.",
                "",
                "Tool Call Order:",
                "1. Call `dsa_get_settings` and `dsa_get_mock_history` to calibrate difficulty and language.",
                "2. Call `dsa_start_mock_interview` with the agreed `mode` and `durationMinutes` (30, 45, or 60).",
                "3. For each selected problem, call `dsa_get_problem` — keep `hints`, `keyInsight`, and `approachSteps` hidden.",
                "4. Act as an interviewer: ask for clarifying questions, edge cases, brute-force vs optimal approach, and complexity before coding. Offer minimal nudges only if stuck.",
                "5. When the candidate shares code, run it via `dsa_run_sandbox_tests` (keep `recordResult: false` during the timed run unless asked).",
                "6. After the interview ends, debrief strengths, bugs, and complexity. Log `dsa_update_problem` outcomes honestly (with `usedHints: true` if nudges were given) only after user confirmation.",
                "",
                COACHING_RULES,
              ].join("\n"),
            },
          },
        ],
      };
    },
  );
}
