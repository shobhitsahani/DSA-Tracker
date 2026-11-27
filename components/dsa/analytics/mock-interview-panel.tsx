"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2Icon,
  ClockIcon,
  ExternalLinkIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
} from "lucide-react";
import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

import { RulerMark } from "@/components/empty-states/line-art";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { dsaCurriculum, dsaProblemById } from "@/content/dsa";
import type { DSADifficulty } from "@/content/dsa/schema";
import {
  evaluateMockInterviewSession,
  selectMockInterviewQuestions,
  type MockInterviewDuration,
  type MockInterviewMode,
} from "@/lib/dsa/mock-interview";
import { getProblemProgress, isProblemSolved } from "@/lib/dsa/progress";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import type { MockInterviewResult, MockInterviewSession } from "@/types/dsa";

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

export function MockInterviewPanel() {
  const snapshot = useDSAStore((state) => state.snapshot);
  const startMockInterview = useDSAStore((state) => state.startMockInterview);
  const completeMockInterview = useDSAStore(
    (state) => state.completeMockInterview,
  );
  const pending = useDSAStore((state) => state.pending);

  const [duration, setDuration] = useState<MockInterviewDuration>(45);
  const [mode, setMode] = useState<MockInterviewMode>("product_company");
  const [phaseOrder, setPhaseOrder] = useState<number>(1);
  const [difficulty, setDifficulty] = useState<DSADifficulty>("Medium");
  const [excludeSolved, setExcludeSolved] = useState(true);

  const [activeSession, setActiveSession] =
    useState<MockInterviewSession | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [results, setResults] = useState<Record<number, MockInterviewResult>>(
    {},
  );
  const [sessionNotes, setSessionNotes] = useState("");
  const [lastCompleted, setLastCompleted] =
    useState<MockInterviewSession | null>(null);

  useEffect(() => {
    if (!activeSession || timerPaused || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession, timerPaused, secondsLeft]);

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
      const defaultPerProblem = Math.max(
        5,
        Math.round(duration / picked.length),
      );
      for (const problem of picked) {
        initialResults[problem.id] = {
          problemId: problem.id,
          solved: false,
          timeSpentMinutes: defaultPerProblem,
          usedHint: false,
          codeQualityScore: 3,
          communicationScore: 3,
        };
      }
      setResults(initialResults);
      setSessionNotes("");
      setLastCompleted(null);
      setActiveSession(session);
      setSecondsLeft(duration * 60);
      setTimerPaused(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to start mock interview.",
      );
    }
  }

  async function handleCompleteSession() {
    if (!activeSession) return;
    const resultList = activeSession.problemIds
      .map((id) => results[id])
      .filter((r): r is MockInterviewResult => Boolean(r));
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
      toast.error(
        err instanceof Error ? err.message : "Failed to complete mock interview.",
      );
    }
  }

  const completedHistory = useMemo(
    () =>
      snapshot.mockInterviews
        .filter((m) => m.completedAt !== null && m.overallScore !== null)
        .sort((a, b) =>
          (a.completedAt ?? "").localeCompare(b.completedAt ?? ""),
        ),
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

  return (
    <section className="space-y-6">
      <div className="border-b border-hairline pb-4">
        <p className="font-mono text-micro tracking-[0.14em] text-phase-1 uppercase">
          Mock interview mode
        </p>
        <h2 className="mt-1.5 font-display text-title-sm font-semibold text-ink">
          Timed interview simulator
        </h2>
        <p className="mt-1 font-sans text-body text-ink-muted">
          Generate 30m (1 problem), 45m (2 problems), or 60m (3 problems) sets
          and record code quality & communication scores.
        </p>
      </div>

      {activeSession ? (
        <div className="space-y-5 rounded-sm border border-hairline-strong bg-panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
            <div className="flex items-center gap-2">
              <Badge variant="phase-1">Live mock</Badge>
              <span className="font-mono text-micro text-ink-subtle uppercase">
                {activeSession.durationMinutes} min ·{" "}
                {activeSession.problemIds.length} problems
              </span>
            </div>

            <div className="flex items-center gap-2">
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

          <div className="space-y-4">
            {activeSession.problemIds.map((problemId, idx) => {
              const problem = dsaProblemById.get(problemId);
              const res = results[problemId];
              if (!problem || !res) return null;

              return (
                <div
                  key={problemId}
                  className="space-y-3 rounded-sm border border-hairline bg-raised p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-micro text-ink-subtle">
                        Q{idx + 1}
                      </span>
                      <Badge variant={phaseBadgeVariant(problem.phaseOrder)}>
                        P{String(problem.phaseOrder).padStart(2, "0")}
                      </Badge>
                      <Badge variant="outline">{problem.difficulty}</Badge>
                      <span className="font-sans text-body font-medium text-ink">
                        #{problem.id} · {problem.title}
                      </span>
                    </div>
                    <a
                      href={problem.url}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                      )}
                    >
                      Solve
                      <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="grid gap-3 pt-2 sm:grid-cols-5">
                    <label className="flex items-center gap-2 font-mono text-micro text-ink">
                      <Checkbox
                        checked={res.solved}
                        onCheckedChange={(checked) =>
                          setResults((prev) => ({
                            ...prev,
                            [problemId]: { ...res, solved: Boolean(checked) },
                          }))
                        }
                      />
                      Solved
                    </label>

                    <label className="flex items-center gap-2 font-mono text-micro text-ink">
                      <Checkbox
                        checked={res.usedHint}
                        onCheckedChange={(checked) =>
                          setResults((prev) => ({
                            ...prev,
                            [problemId]: { ...res, usedHint: Boolean(checked) },
                          }))
                        }
                      />
                      Used hint
                    </label>

                    <div>
                      <span className="font-mono text-micro text-ink-subtle">
                        Minutes
                      </span>
                      <Input
                        type="number"
                        min={0}
                        max={120}
                        value={res.timeSpentMinutes}
                        onChange={(e) =>
                          setResults((prev) => ({
                            ...prev,
                            [problemId]: {
                              ...res,
                              timeSpentMinutes: Math.max(
                                0,
                                Number(e.target.value) || 0,
                              ),
                            },
                          }))
                        }
                        className="mt-1 h-8 font-mono"
                      />
                    </div>

                    <div>
                      <span className="font-mono text-micro text-ink-subtle">
                        Code quality (1–5)
                      </span>
                      <Input
                        type="number"
                        min={1}
                        max={5}
                        value={res.codeQualityScore ?? 3}
                        onChange={(e) =>
                          setResults((prev) => ({
                            ...prev,
                            [problemId]: {
                              ...res,
                              codeQualityScore: Math.max(
                                1,
                                Math.min(5, Number(e.target.value) || 3),
                              ),
                            },
                          }))
                        }
                        className="mt-1 h-8 font-mono"
                      />
                    </div>

                    <div>
                      <span className="font-mono text-micro text-ink-subtle">
                        Communication (1–5)
                      </span>
                      <Input
                        type="number"
                        min={1}
                        max={5}
                        value={res.communicationScore ?? 3}
                        onChange={(e) =>
                          setResults((prev) => ({
                            ...prev,
                            [problemId]: {
                              ...res,
                              communicationScore: Math.max(
                                1,
                                Math.min(5, Number(e.target.value) || 3),
                              ),
                            },
                          }))
                        }
                        className="mt-1 h-8 font-mono"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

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

          <div className="flex justify-end">
            <Button
              type="button"
              disabled={pending !== null}
              onClick={() => void handleCompleteSession()}
            >
              <CheckCircle2Icon className="size-4" aria-hidden="true" />
              Submit & score session
            </Button>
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
              <span className="font-mono text-micro text-ink-subtle uppercase">
                Mode
              </span>
              <Select
                value={mode}
                onValueChange={(val) => {
                  if (val) setMode(val as MockInterviewMode);
                }}
              >
                <SelectTrigger className="mt-1.5 w-full">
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
                  <SelectTrigger className="mt-1.5 w-full">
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
                  <SelectTrigger className="mt-1.5 w-full">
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
                  onCheckedChange={(checked) =>
                    setExcludeSolved(Boolean(checked))
                  }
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
                  <p className="mt-1 font-display text-title-sm font-semibold text-ink">
                    Score: {Math.round(evalSummary.overallScore)}% (
                    {evalSummary.solvedCount}/{evalSummary.totalCount} solved)
                  </p>
                  <p className="mt-1 font-mono text-micro text-ink-muted">
                    Time: {evalSummary.totalTimeMinutes}m · Hints:{" "}
                    {evalSummary.usedHintsCount} · Quality:{" "}
                    {evalSummary.avgCodeQuality ?? "—"}/5 · Comm:{" "}
                    {evalSummary.avgCommunication ?? "—"}/5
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
        <div className="rounded-sm border border-hairline bg-panel p-5">
          <h3 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
            Mock score trend
          </h3>
          <div className="mt-4">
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

        <div className="rounded-sm border border-hairline bg-panel p-5">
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
                .map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div>
                      <p className="font-mono text-caption text-ink">
                        {m.durationMinutes}m · {m.problemIds.length} problems
                      </p>
                      <p className="font-mono text-micro text-ink-subtle">
                        {(m.completedAt ?? m.startedAt).slice(0, 10)}
                      </p>
                    </div>
                    <Badge
                      variant={
                        (m.overallScore ?? 0) >= 70 ? "phase-1" : "outline"
                      }
                    >
                      {Math.round(m.overallScore ?? 0)}%
                    </Badge>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
