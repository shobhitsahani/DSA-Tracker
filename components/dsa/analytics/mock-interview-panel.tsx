"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  ExternalLinkIcon,
  LightbulbIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SendIcon,
  ShieldCheckIcon,
  TerminalIcon,
  XCircleIcon,
} from "lucide-react";
import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { isAuthRequiredError, useAuth } from "@/components/auth/auth-provider";
import {
  SANDBOX_LANGUAGE_LABELS,
  SandboxCodeEditor,
} from "@/components/dsa/analytics/sandbox-code-editor";
import { RulerMark } from "@/components/empty-states/line-art";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { dsaCurriculum, dsaPhaseById, dsaProblemById } from "@/content/dsa";
import type { DSADifficulty } from "@/content/dsa/schema";
import {
  evaluateMockInterviewSession,
  selectMockInterviewQuestions,
  type MockInterviewDuration,
  type MockInterviewMode,
} from "@/lib/dsa/mock-interview";
import { getProblemProgress, isProblemSolved } from "@/lib/dsa/progress";
import { getProblemSandboxConfig } from "@/lib/dsa/sandbox-tests";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import type {
  MockInterviewResult,
  MockInterviewSession,
  SandboxExecuteMode,
  SandboxExecuteResponse,
  SandboxLanguage,
} from "@/types/dsa";

const trendConfig = {
  score: { label: "Score %", color: "var(--track-accent)" },
} satisfies ChartConfig;

const MODE_LABELS: Record<MockInterviewMode, string> = {
  random: "Random mix",
  topic: "By phase / topic",
  difficulty: "By difficulty",
  mixed_easy_medium: "Mixed Easy + Medium",
  product_company: "Product company",
};

type ExecutionState = {
  mode: SandboxExecuteMode;
  response: SandboxExecuteResponse;
};

export function MockInterviewPanel() {
  const auth = useAuth();
  const snapshot = useDSAStore((state) => state.snapshot);
  const startMockInterview = useDSAStore((state) => state.startMockInterview);
  const completeMockInterview = useDSAStore((state) => state.completeMockInterview);
  const pending = useDSAStore((state) => state.pending);

  const [duration, setDuration] = useState<MockInterviewDuration>(45);
  const [mode, setMode] = useState<MockInterviewMode>("product_company");
  const [phaseOrder, setPhaseOrder] = useState<number>(1);
  const [difficulty, setDifficulty] = useState<DSADifficulty>("Medium");
  const [excludeSolved, setExcludeSolved] = useState(true);

  const [activeSession, setActiveSession] = useState<MockInterviewSession | null>(null);
  const [activeProblemIdx, setActiveProblemIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);

  const [results, setResults] = useState<Record<number, MockInterviewResult>>({});
  const [languageByProblem, setLanguageByProblem] = useState<
    Record<number, SandboxLanguage>
  >({});
  const [codeByProblemLang, setCodeByProblemLang] = useState<Record<string, string>>({});
  const [revealedHintsByProblem, setRevealedHintsByProblem] = useState<
    Record<number, number>
  >({});
  const [executionByProblem, setExecutionByProblem] = useState<
    Record<number, ExecutionState>
  >({});
  const [problemElapsedSeconds, setProblemElapsedSeconds] = useState<
    Record<number, number>
  >({});

  const [executingMode, setExecutingMode] = useState<SandboxExecuteMode | null>(null);
  const [sandboxConfigError, setSandboxConfigError] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState("");
  const [lastCompleted, setLastCompleted] = useState<MockInterviewSession | null>(null);

  const activeProblemId = activeSession?.problemIds[activeProblemIdx] ?? null;

  useEffect(() => {
    if (!activeSession || timerPaused || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
      if (activeProblemId !== null) {
        setProblemElapsedSeconds((prev) => ({
          ...prev,
          [activeProblemId]: (prev[activeProblemId] ?? 0) + 1,
        }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession, timerPaused, secondsLeft, activeProblemId]);

  async function handleStartSession() {
    const excludeProblemIds = excludeSolved
      ? dsaCurriculum.problems
          .filter((p) => isProblemSolved(getProblemProgress(snapshot, p.id).status))
          .map((p) => p.id)
      : [];

    const picked = selectMockInterviewQuestions(dsaCurriculum.problems, {
      durationMinutes: duration,
      mode,
      phaseOrder,
      difficulty,
      excludeProblemIds,
    });

    if (picked.length === 0) {
      toast.error("No matching problems found for this configuration.");
      return;
    }

    try {
      const session = await startMockInterview({
        durationMinutes: duration,
        problemIds: picked.map((p) => p.id),
      });

      const initialResults: Record<number, MockInterviewResult> = {};
      const initialCode: Record<string, string> = {};
      const initialLanguages: Record<number, SandboxLanguage> = {};
      const initialElapsed: Record<number, number> = {};

      for (const problem of picked) {
        const config = getSandboxConfigForLanguage(problem.id, "python");
        initialLanguages[problem.id] = "python";
        initialCode[codeKey(problem.id, "python")] = config.starterCode;
        initialElapsed[problem.id] = 0;
        initialResults[problem.id] = {
          problemId: problem.id,
          solved: false,
          timeSpentMinutes: 0,
          usedHint: false,
          codeQualityScore: null,
          communicationScore: null,
          submittedCode: config.starterCode,
          language: "python",
          testsPassed: 0,
          testsTotal: 0,
          runtimeMs: null,
          timedOut: false,
          sandboxVerified: false,
        };
      }

      setResults(initialResults);
      setLanguageByProblem(initialLanguages);
      setCodeByProblemLang(initialCode);
      setRevealedHintsByProblem({});
      setExecutionByProblem({});
      setProblemElapsedSeconds(initialElapsed);
      setSandboxConfigError(null);
      setSessionNotes("");
      setLastCompleted(null);
      setActiveProblemIdx(0);
      setActiveSession(session);
      setSecondsLeft(duration * 60);
      setTimerPaused(false);
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to start mock interview.");
    }
  }

  function handleLanguageChange(problemId: number, nextLanguage: SandboxLanguage) {
    setLanguageByProblem((prev) => ({ ...prev, [problemId]: nextLanguage }));
    const key = codeKey(problemId, nextLanguage);
    setCodeByProblemLang((prev) => {
      if (prev[key] !== undefined) return prev;
      const config = getSandboxConfigForLanguage(problemId, nextLanguage);
      return { ...prev, [key]: config.starterCode };
    });
  }

  async function handleExecuteSandbox(execMode: SandboxExecuteMode) {
    if (!auth.requireAuth()) return;
    if (!activeSession || activeProblemId === null) return;
    const activeLang = languageByProblem[activeProblemId] ?? "python";
    const code = (
      codeByProblemLang[codeKey(activeProblemId, activeLang)] ?? ""
    ).trimEnd();
    if (!code.trim()) {
      toast.error(
        `Write ${SANDBOX_LANGUAGE_LABELS[activeLang]} code before running tests.`,
      );
      return;
    }

    setExecutingMode(execMode);
    setSandboxConfigError(null);

    try {
      const response = await fetch("/api/dsa/mock-interviews/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: activeSession.id,
          problemId: activeProblemId,
          code,
          mode: execMode,
          language: activeLang,
        }),
      });

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Sandbox returned an unreadable response.");
      }

      if (response.status === 503) {
        const message =
          extractErrorMessage(payload) ??
          "E2B sandbox is not configured on the server. Set E2B_API_KEY in .env.local and restart.";
        setSandboxConfigError(message);
        toast.error("E2B_API_KEY is not configured.");
        return;
      }

      if (!response.ok) {
        throw new Error(extractErrorMessage(payload) ?? "Sandbox execution failed.");
      }

      const data = extractSandboxData(payload);
      setExecutionByProblem((prev) => ({
        ...prev,
        [activeProblemId]: { mode: execMode, response: data },
      }));

      if (execMode === "submit") {
        const elapsedMins = Math.max(
          1,
          Math.round((problemElapsedSeconds[activeProblemId] ?? 0) / 60),
        );
        setResults((prev) => {
          const current = prev[activeProblemId];
          if (!current) return prev;
          return {
            ...prev,
            [activeProblemId]: {
              ...current,
              submittedCode: code,
              language: activeLang,
              testsPassed: data.passedCount,
              testsTotal: data.totalCount,
              runtimeMs: data.runtimeMs,
              timedOut: data.timedOut,
              sandboxVerified: true,
              solved: data.passedAll && data.totalCount > 0,
              timeSpentMinutes: elapsedMins,
            },
          };
        });

        if (data.passedAll && data.totalCount > 0) {
          toast.success(
            `All ${data.totalCount} tests passed in E2B (${data.runtimeMs ?? 0}ms).`,
          );
        } else {
          toast.error(`Passed ${data.passedCount}/${data.totalCount} tests in E2B.`);
        }
      } else if (data.passedAll && data.totalCount > 0) {
        toast.success(`Sample tests passed (${data.passedCount}/${data.totalCount}).`);
      } else {
        toast.error(`Sample tests: ${data.passedCount}/${data.totalCount} passed.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to execute code in E2B.");
    } finally {
      setExecutingMode(null);
    }
  }

  function handleRevealHint(problemId: number) {
    const problem = dsaProblemById.get(problemId);
    if (!problem) return;
    const maxHints = Math.max(1, problem.hints.length + 1);
    setRevealedHintsByProblem((prev) => ({
      ...prev,
      [problemId]: Math.min(maxHints, (prev[problemId] ?? 0) + 1),
    }));
    setResults((prev) => {
      const current = prev[problemId];
      if (!current || current.usedHint) return prev;
      return {
        ...prev,
        [problemId]: { ...current, usedHint: true },
      };
    });
  }

  async function handleCompleteSession() {
    if (!activeSession) return;
    const resultList = activeSession.problemIds
      .map((id): MockInterviewResult | null => {
        const base = results[id];
        if (!base) return null;
        const elapsedMins =
          base.timeSpentMinutes > 0
            ? base.timeSpentMinutes
            : Math.max(1, Math.round((problemElapsedSeconds[id] ?? 0) / 60));
        const lang = base.sandboxVerified
          ? (base.language ?? languageByProblem[id] ?? "python")
          : (languageByProblem[id] ?? base.language ?? "python");
        return {
          ...base,
          language: lang,
          submittedCode: codeByProblemLang[codeKey(id, lang)] ?? base.submittedCode,
          timeSpentMinutes: elapsedMins,
        };
      })
      .filter((r): r is MockInterviewResult => r !== null);

    try {
      const completed = await completeMockInterview(activeSession.id, {
        results: resultList,
        notes: sessionNotes.trim(),
      });
      setLastCompleted(completed);
      setActiveSession(null);
      toast.success(
        `Mock interview saved (${Math.round(completed.overallScore ?? 0)}%).`,
      );
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(
        err instanceof Error ? err.message : "Failed to complete mock interview.",
      );
    }
  }

  const liveEvaluation = useMemo(() => {
    if (!activeSession) return null;
    return evaluateMockInterviewSession({
      durationMinutes: activeSession.durationMinutes,
      problemIds: activeSession.problemIds,
      results: activeSession.problemIds
        .map((id) => results[id])
        .filter((r): r is MockInterviewResult => Boolean(r)),
    });
  }, [activeSession, results]);

  const completedHistory = useMemo(
    () =>
      snapshot.mockInterviews
        .filter((m) => m.completedAt !== null && m.overallScore !== null)
        .sort((a, b) => (a.completedAt ?? "").localeCompare(b.completedAt ?? "")),
    [snapshot.mockInterviews],
  );

  const trendData = useMemo(
    () =>
      completedHistory.map((m, idx) => ({
        session: `M${idx + 1}`,
        score: Math.round(m.overallScore ?? 0),
        date: (m.completedAt ?? m.startedAt).slice(0, 10),
      })),
    [completedHistory],
  );

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const currentProblem =
    activeProblemId !== null ? (dsaProblemById.get(activeProblemId) ?? null) : null;
  const currentPhase = currentProblem
    ? (dsaPhaseById.get(`phase-${currentProblem.phaseOrder}`) ?? null)
    : null;
  const currentResult =
    activeProblemId !== null ? (results[activeProblemId] ?? null) : null;
  const currentLanguage: SandboxLanguage =
    activeProblemId !== null
      ? (languageByProblem[activeProblemId] ?? "python")
      : "python";
  const currentSandboxConfig =
    activeProblemId !== null
      ? getSandboxConfigForLanguage(activeProblemId, currentLanguage)
      : null;
  const currentExecution =
    activeProblemId !== null ? (executionByProblem[activeProblemId] ?? null) : null;
  const currentHintsRevealed =
    activeProblemId !== null ? (revealedHintsByProblem[activeProblemId] ?? 0) : 0;

  return (
    <section className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-micro tracking-[0.14em] text-phase-1 uppercase">
          Mock interview mode
        </p>
        <h2 className="mt-1.5 font-display text-title-sm font-semibold text-ink">
          Timed E2B sandbox simulator
        </h2>
        <p className="mt-1 font-sans text-body text-ink-muted">
          Solve 30m (1 problem), 45m (2 problems), or 60m (3 problems) sets in an isolated
          multi-language sandbox with automated test grading.
        </p>
      </div>

      {activeSession && currentProblem && currentResult && currentSandboxConfig ? (
        <div className="space-y-4 rounded-sm border border-hairline-strong bg-panel p-4 sm:p-5">
          {/* Top bar: session badge, problem switcher, countdown timer, controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="phase-1">Live sandbox</Badge>
              <span className="font-mono text-micro text-ink-subtle uppercase tabular-nums">
                {activeSession.durationMinutes}m · {activeSession.problemIds.length}{" "}
                problems
              </span>
              {liveEvaluation && (
                <Badge variant={liveEvaluation.passed ? "phase-1" : "outline"}>
                  Score {Math.round(liveEvaluation.overallScore)}%
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 font-mono text-caption font-semibold tabular-nums",
                  secondsLeft <= 300 ? "text-phase-4" : "text-ink",
                )}
              >
                <ClockIcon className="size-4" aria-hidden="true" />
                {mins}:{secs}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTimerPaused((prev) => !prev)}
              >
                {timerPaused ? (
                  <>
                    <PlayIcon className="size-3.5" aria-hidden="true" />
                    Resume
                  </>
                ) : (
                  <>
                    <PauseIcon className="size-3.5" aria-hidden="true" />
                    Pause
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveSession(null)}
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                Discard
              </Button>
            </div>
          </div>

          {/* Multi-problem switcher tabs */}
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Session problems"
          >
            {activeSession.problemIds.map((pid, idx) => {
              const prob = dsaProblemById.get(pid);
              const res = results[pid];
              const isSelected = idx === activeProblemIdx;
              const isVerifiedPass = Boolean(res?.sandboxVerified && res.solved);
              return (
                <Button
                  key={pid}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  size="sm"
                  variant={isSelected ? "default" : "outline"}
                  onClick={() => setActiveProblemIdx(idx)}
                  className="font-mono tabular-nums"
                >
                  <span>Q{idx + 1}</span>
                  <span className="hidden sm:inline">· #{pid}</span>
                  {prob && (
                    <span className="max-w-[140px] truncate font-sans normal-case">
                      {prob.title}
                    </span>
                  )}
                  {isVerifiedPass && (
                    <CheckCircle2Icon
                      className="size-3.5 text-success"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              );
            })}
          </div>

          {sandboxConfigError && (
            <Alert
              variant="destructive"
              className="rounded-sm border-danger/40 bg-danger/10"
            >
              <AlertTriangleIcon className="size-4" aria-hidden="true" />
              <AlertTitle className="font-mono text-caption uppercase">
                E2B Sandbox Unconfigured (503)
              </AlertTitle>
              <AlertDescription className="font-sans text-body text-ink">
                {sandboxConfigError}
              </AlertDescription>
            </Alert>
          )}

          {/* Split-pane workspace: stacked on mobile, 5/7 split on lg+ */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left pane: Problem brief, pattern, complexity, constraints, hints */}
            <div className="min-w-0 space-y-4 rounded-sm border border-hairline bg-raised p-4 lg:col-span-5">
              <div className="space-y-2 border-b border-hairline pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={phaseBadgeVariant(currentProblem.phaseOrder)}>
                      P{String(currentProblem.phaseOrder).padStart(2, "0")}
                    </Badge>
                    <Badge variant="outline">{currentProblem.difficulty}</Badge>
                    <Badge variant="secondary">{currentProblem.pattern}</Badge>
                  </div>
                  <a
                    href={currentProblem.url}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                  >
                    Problem link
                    <ExternalLinkIcon className="size-3" aria-hidden="true" />
                  </a>
                </div>

                <h3 className="font-display text-title-sm font-semibold text-ink">
                  #{currentProblem.id} · {currentProblem.title}
                </h3>
                {currentPhase && (
                  <p className="font-sans text-body text-ink-muted">
                    {currentPhase.summary}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-sm border border-hairline bg-panel p-2.5">
                  <span className="font-mono text-micro text-ink-subtle uppercase">
                    Target Time
                  </span>
                  <p className="mt-0.5 font-mono text-caption text-ink tabular-nums">
                    {currentProblem.optimalTime}
                  </p>
                </div>
                <div className="rounded-sm border border-hairline bg-panel p-2.5">
                  <span className="font-mono text-micro text-ink-subtle uppercase">
                    Target Space
                  </span>
                  <p className="mt-0.5 font-mono text-caption text-ink tabular-nums">
                    {currentProblem.optimalSpace}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 rounded-sm border border-hairline bg-panel p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-micro text-ink-subtle uppercase">
                    Sandbox Suite
                  </span>
                  <Badge
                    variant={currentSandboxConfig.hasFullSuite ? "phase-1" : "outline"}
                  >
                    {currentSandboxConfig.hasFullSuite ? "Full suite" : "Sample suite"}
                  </Badge>
                </div>
                <p className="font-mono text-micro text-ink-muted tabular-nums">
                  {currentSandboxConfig.publicTestsCount} sample ·{" "}
                  {currentSandboxConfig.hiddenTestsCount} hidden tests · Entry:{" "}
                  {currentSandboxConfig.isClassBased
                    ? `class ${currentSandboxConfig.functionName}`
                    : `${currentSandboxConfig.functionName}()`}
                </p>
              </div>

              {/* Hints section */}
              <div className="space-y-2.5 rounded-sm border border-hairline bg-panel p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-micro text-ink-subtle uppercase">
                    Hints ({currentHintsRevealed}/
                    {Math.max(1, currentProblem.hints.length + 1)})
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={
                      currentHintsRevealed >= Math.max(1, currentProblem.hints.length + 1)
                    }
                    onClick={() => handleRevealHint(currentProblem.id)}
                  >
                    <LightbulbIcon className="size-3" aria-hidden="true" />
                    Reveal Hint
                  </Button>
                </div>

                {currentResult.usedHint && (
                  <p className="font-mono text-micro text-warning">
                    Hint penalty active for this problem (usedHint: true).
                  </p>
                )}

                {currentHintsRevealed === 0 ? (
                  <p className="font-sans text-caption text-ink-muted">
                    Try solving without hints for full score. Revealing a hint applies a
                    scoring penalty.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {currentProblem.hints
                      .slice(0, currentHintsRevealed)
                      .map((hint, idx) => (
                        <li
                          key={idx}
                          className="rounded-xs border border-hairline bg-raised px-2.5 py-2 font-sans text-caption text-ink"
                        >
                          <span className="mr-1.5 font-mono text-micro text-ink-subtle">
                            H{idx + 1}.
                          </span>
                          {hint}
                        </li>
                      ))}
                    {currentHintsRevealed > currentProblem.hints.length && (
                      <li className="rounded-xs border border-hairline bg-raised px-2.5 py-2 font-sans text-caption text-ink">
                        <span className="mr-1.5 font-mono text-micro text-phase-1 uppercase">
                          Insight:
                        </span>
                        {currentProblem.keyInsight}
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>

            {/* Right pane: Multi-language editor, Run/Submit actions, E2B test results */}
            <div className="min-w-0 space-y-4 lg:col-span-7">
              <SandboxCodeEditor
                value={
                  codeByProblemLang[codeKey(currentProblem.id, currentLanguage)] ??
                  currentSandboxConfig.starterCode
                }
                onChange={(nextCode) =>
                  setCodeByProblemLang((prev) => ({
                    ...prev,
                    [codeKey(currentProblem.id, currentLanguage)]: nextCode,
                  }))
                }
                starterCode={currentSandboxConfig.starterCode}
                language={currentLanguage}
                onLanguageChange={(nextLang) =>
                  handleLanguageChange(currentProblem.id, nextLang)
                }
                disabled={executingMode !== null}
                functionName={currentSandboxConfig.functionName}
                isClassBased={currentSandboxConfig.isClassBased}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={executingMode !== null || pending !== null}
                    onClick={() => void handleExecuteSandbox("run")}
                  >
                    <PlayIcon className="size-3.5" aria-hidden="true" />
                    {executingMode === "run" ? "Running samples..." : "Run Sample Tests"}
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    disabled={executingMode !== null || pending !== null}
                    onClick={() => void handleExecuteSandbox("submit")}
                  >
                    <SendIcon className="size-3.5" aria-hidden="true" />
                    {executingMode === "submit"
                      ? "Grading in E2B..."
                      : "Submit & Grade in E2B"}
                  </Button>
                </div>

                {currentResult.sandboxVerified && (
                  <Badge variant={currentResult.solved ? "phase-1" : "destructive"}>
                    <ShieldCheckIcon className="size-3" aria-hidden="true" />
                    {currentResult.solved
                      ? `Verified ${currentResult.testsPassed}/${currentResult.testsTotal}`
                      : `Graded ${currentResult.testsPassed}/${currentResult.testsTotal}`}
                  </Badge>
                )}
              </div>

              {/* Per-test results, diff, stdout/stderr */}
              {currentExecution && (
                <div className="space-y-3 rounded-sm border border-hairline bg-raised p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          currentExecution.response.passedAll ? "phase-1" : "destructive"
                        }
                      >
                        {currentExecution.mode === "submit" ? "E2B Grade" : "Sample Run"}:{" "}
                        {currentExecution.response.passedCount}/
                        {currentExecution.response.totalCount} passed
                      </Badge>
                      {currentExecution.response.timedOut && (
                        <Badge variant="destructive">Timed out</Badge>
                      )}
                    </div>
                    {currentExecution.response.runtimeMs !== null && (
                      <span className="font-mono text-micro text-ink-muted tabular-nums">
                        {Math.round(currentExecution.response.runtimeMs)} ms
                      </span>
                    )}
                  </div>

                  {currentExecution.response.testResults.length > 0 && (
                    <ul className="space-y-2">
                      {currentExecution.response.testResults.map((test, idx) => (
                        <li
                          key={`${test.name}-${idx}`}
                          className={cn(
                            "rounded-xs border px-3 py-2",
                            test.passed
                              ? "border-success/30 bg-success/10"
                              : "border-danger/30 bg-danger/10",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-caption text-ink">
                              {test.passed ? (
                                <CheckCircle2Icon
                                  className="size-3.5 text-success"
                                  aria-hidden="true"
                                />
                              ) : (
                                <XCircleIcon
                                  className="size-3.5 text-danger"
                                  aria-hidden="true"
                                />
                              )}
                              {test.name}
                            </span>
                            <span className="font-mono text-micro text-ink-muted uppercase">
                              {test.passed ? "Pass" : "Fail"}
                            </span>
                          </div>

                          {!test.passed && (
                            <div className="mt-2 grid gap-1.5 font-mono text-micro sm:grid-cols-2">
                              <div className="rounded-xs border border-hairline bg-panel px-2 py-1">
                                <span className="text-ink-subtle uppercase">
                                  Expected:{" "}
                                </span>
                                <span className="break-all text-ink">
                                  {test.expected}
                                </span>
                              </div>
                              <div className="rounded-xs border border-hairline bg-panel px-2 py-1">
                                <span className="text-ink-subtle uppercase">
                                  Actual:{" "}
                                </span>
                                <span className="break-all text-danger">
                                  {test.actual}
                                </span>
                              </div>
                              {test.error && (
                                <div className="rounded-xs border border-danger/30 bg-panel px-2 py-1 break-all text-danger sm:col-span-2">
                                  {test.error}
                                </div>
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  {currentExecution.response.stderr && (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 font-mono text-micro text-danger uppercase">
                        <TerminalIcon className="size-3" aria-hidden="true" />
                        Stderr / Traceback
                      </span>
                      <pre className="max-h-48 overflow-auto rounded-xs border border-danger/30 bg-panel p-2.5 font-mono text-micro whitespace-pre-wrap text-danger">
                        {currentExecution.response.stderr}
                      </pre>
                    </div>
                  )}

                  {currentExecution.response.stdout && (
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1.5 font-mono text-micro text-ink-subtle uppercase">
                        <TerminalIcon className="size-3" aria-hidden="true" />
                        Stdout
                      </span>
                      <pre className="max-h-36 overflow-auto rounded-xs border border-hairline bg-panel p-2.5 font-mono text-micro whitespace-pre-wrap text-ink">
                        {currentExecution.response.stdout}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Reflection notes + Save session */}
          <div className="space-y-3 border-t border-hairline pt-4">
            <div>
              <label
                htmlFor="mock-session-notes"
                className="font-mono text-micro text-ink-subtle uppercase"
              >
                Post-session reflection notes
              </label>
              <Textarea
                id="mock-session-notes"
                rows={2}
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
                placeholder="Edge cases missed, pacing notes, or follow-up topics..."
                className="mt-1.5"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono text-micro text-ink-muted tabular-nums">
                {liveEvaluation
                  ? `Verified ${liveEvaluation.solvedCount}/${liveEvaluation.totalCount} solved · Auto-score ${Math.round(liveEvaluation.overallScore)}%`
                  : "Submit solutions in E2B to record verified scores."}
              </p>
              <Button
                type="button"
                disabled={pending !== null || executingMode !== null}
                onClick={() => void handleCompleteSession()}
              >
                <CheckCircle2Icon className="size-4" aria-hidden="true" />
                Save Session
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-sm border border-hairline bg-panel p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <span className="font-mono text-micro text-ink-subtle uppercase">
                Duration
              </span>
              <div className="mt-1.5 flex gap-2">
                {([30, 45, 60] as const).map((d) => (
                  <Button
                    key={d}
                    type="button"
                    size="sm"
                    variant={duration === d ? "default" : "outline"}
                    onClick={() => setDuration(d)}
                  >
                    {d}m
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <span className="font-mono text-micro text-ink-subtle uppercase">Mode</span>
              <Select
                value={mode}
                onValueChange={(val) => {
                  if (val) setMode(val as MockInterviewMode);
                }}
              >
                <SelectTrigger aria-label="Mock interview mode" className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(MODE_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {mode === "topic" && (
              <div>
                <span className="font-mono text-micro text-ink-subtle uppercase">
                  Phase
                </span>
                <Select
                  value={String(phaseOrder)}
                  onValueChange={(val) => {
                    if (val) setPhaseOrder(Number(val));
                  }}
                >
                  <SelectTrigger
                    aria-label="Mock interview phase"
                    className="mt-1.5 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dsaCurriculum.phases
                      .filter((p) => p.problemIds.length > 0)
                      .map((p) => (
                        <SelectItem key={p.id} value={String(p.order)}>
                          P{String(p.order).padStart(2, "0")} · {p.title}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {mode === "difficulty" && (
              <div>
                <span className="font-mono text-micro text-ink-subtle uppercase">
                  Difficulty
                </span>
                <Select
                  value={difficulty}
                  onValueChange={(val) => {
                    if (val) setDifficulty(val as DSADifficulty);
                  }}
                >
                  <SelectTrigger
                    aria-label="Mock interview difficulty"
                    className="mt-1.5 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Easy">Easy</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Hard">Hard</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-end">
              <label className="flex items-center gap-2 font-mono text-micro text-ink">
                <Checkbox
                  checked={excludeSolved}
                  onCheckedChange={(checked) => setExcludeSolved(Boolean(checked))}
                />
                Prefer unsolved problems
              </label>
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-hairline pt-4">
            <Button
              type="button"
              size="sm"
              disabled={pending !== null}
              onClick={() => void handleStartSession()}
            >
              <PlayIcon className="size-3.5" aria-hidden="true" />
              Start {duration}m mock interview
            </Button>
          </div>
        </div>
      )}

      {lastCompleted && (
        <div className="rounded-sm border border-phase-1/40 bg-panel p-5">
          {(() => {
            const evalSummary = evaluateMockInterviewSession(lastCompleted);
            return (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-micro text-phase-1 uppercase">
                    Latest session result
                  </p>
                  <p className="mt-1 font-display text-title-sm font-semibold text-ink tabular-nums">
                    Score: {Math.round(evalSummary.overallScore)}% (
                    {evalSummary.solvedCount}/{evalSummary.totalCount} solved)
                  </p>
                  <p className="mt-1 font-mono text-micro text-ink-muted tabular-nums">
                    Time: {evalSummary.totalTimeMinutes}m · Hints:{" "}
                    {evalSummary.usedHintsCount}
                  </p>
                </div>
                <Badge variant={evalSummary.passed ? "phase-1" : "destructive"}>
                  {evalSummary.passed ? "Passed (>= 70%)" : "Needs review"}
                </Badge>
              </div>
            );
          })()}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 overflow-hidden rounded-sm border border-hairline bg-panel p-5">
          <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
            Mock score trend
          </h3>
          <div className="mt-4 min-w-0 overflow-hidden">
            {trendData.length === 0 ? (
              <Empty className="min-h-[180px] border border-hairline bg-raised py-6">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <RulerMark className="size-8 text-ink-subtle" />
                  </EmptyMedia>
                  <EmptyTitle className="text-body">
                    Complete a mock interview to track score trends.
                  </EmptyTitle>
                </EmptyHeader>
              </Empty>
            ) : (
              <ChartContainer config={trendConfig} className="h-[220px] w-full">
                <LineChart data={trendData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="session" tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="var(--track-accent)"
                    strokeWidth={2}
                    dot={{ fill: "var(--track-accent)" }}
                  />
                </LineChart>
              </ChartContainer>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-sm border border-hairline bg-panel p-5">
          <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
            Past mock sessions ({completedHistory.length})
          </h3>
          {completedHistory.length === 0 ? (
            <p className="mt-4 font-sans text-body text-ink-muted">
              No completed mock sessions yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-hairline">
              {[...completedHistory]
                .reverse()
                .slice(0, 8)
                .map((m) => {
                  const usedLanguages = getSessionLanguages(m);
                  return (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-caption text-ink tabular-nums">
                          {m.durationMinutes}m · {m.problemIds.length} problems
                        </p>
                        <p className="font-mono text-micro text-ink-subtle tabular-nums">
                          {(m.completedAt ?? m.startedAt).slice(0, 10)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {usedLanguages.map((lang) => (
                          <Badge key={lang} variant="outline">
                            {SANDBOX_LANGUAGE_LABELS[lang]}
                          </Badge>
                        ))}
                        <Badge
                          variant={(m.overallScore ?? 0) >= 70 ? "phase-1" : "outline"}
                        >
                          {Math.round(m.overallScore ?? 0)}%
                        </Badge>
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function codeKey(problemId: number, language: SandboxLanguage): string {
  return `${problemId}:${language}`;
}

function buildFallbackStarterCode(
  language: SandboxLanguage,
  functionName: string,
  isClassBased: boolean,
): string {
  switch (language) {
    case "javascript":
      return isClassBased
        ? `class ${functionName} {\n    constructor() {\n    }\n}\n`
        : `function ${functionName}() {\n    \n}\n`;
    case "typescript":
      return isClassBased
        ? `class ${functionName} {\n    constructor() {\n    }\n}\n`
        : `function ${functionName}(...args: unknown[]): unknown {\n    return null;\n}\n`;
    case "java":
      return isClassBased
        ? `class ${functionName} {\n    public ${functionName}() {\n    }\n}\n`
        : `class Solution {\n    public Object ${functionName}() {\n        return null;\n    }\n}\n`;
    case "cpp":
      return isClassBased
        ? `class ${functionName} {\npublic:\n    ${functionName}() {}\n};\n`
        : `class Solution {\npublic:\n    // Implement ${functionName}\n};\n`;
    case "python":
    default:
      return isClassBased
        ? `class ${functionName}:\n    def __init__(self):\n        pass\n`
        : `def ${functionName}():\n    pass\n`;
  }
}

type MultiLangSandboxConfig = ReturnType<typeof getProblemSandboxConfig> & {
  language?: SandboxLanguage;
  starterCode?: string;
};

function getSandboxConfigForLanguage(
  problemId: number,
  language: SandboxLanguage,
): Omit<MultiLangSandboxConfig, "language" | "starterCode"> & {
  language: SandboxLanguage;
  starterCode: string;
} {
  const fn = getProblemSandboxConfig as (
    id: number,
    lang?: SandboxLanguage,
  ) => MultiLangSandboxConfig;
  const config = fn(problemId, language);
  return {
    ...config,
    language: config.language ?? language,
    starterCode:
      config.starterCode ??
      (language === "python"
        ? config.starterCodePython
        : buildFallbackStarterCode(language, config.functionName, config.isClassBased)),
  };
}

function getSessionLanguages(session: MockInterviewSession): SandboxLanguage[] {
  const langs = new Set<SandboxLanguage>();
  for (const res of session.results) {
    const lang = res.language ?? "python";
    if (lang in SANDBOX_LANGUAGE_LABELS) {
      langs.add(lang);
    }
  }
  return langs.size > 0 ? Array.from(langs) : ["python"];
}

function extractErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  if ("error" in payload && payload.error && typeof payload.error === "object") {
    const err = payload.error as { message?: unknown };
    if (typeof err.message === "string" && err.message.trim().length > 0) {
      return err.message;
    }
  }
  if ("message" in payload && typeof payload.message === "string") {
    return payload.message;
  }
  return null;
}

function extractSandboxData(payload: unknown): SandboxExecuteResponse {
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as { data: SandboxExecuteResponse }).data;
  }
  return payload as SandboxExecuteResponse;
}
