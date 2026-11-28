"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2Icon,
  ClockIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { isAuthRequiredError } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  computeNextRevisionSchedule,
  type RevisionQueueItem,
} from "@/lib/dsa/revision";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import type { RevisionOutcome } from "@/types/dsa";

type RevisionSessionProps = {
  items: RevisionQueueItem[];
  intervals: number[];
  onClose: () => void;
};

const OUTCOME_META: ReadonlyArray<{
  outcome: RevisionOutcome;
  label: string;
  hint: string;
  toneClass: string;
}> = [
  {
    outcome: "again",
    label: "Again",
    hint: "Forgot pattern — reset interval",
    toneClass: "border-phase-4/50 hover:bg-phase-4/10",
  },
  {
    outcome: "hard",
    label: "Hard",
    hint: "Recalled with friction",
    toneClass: "border-phase-5/50 hover:bg-phase-5/10",
  },
  {
    outcome: "good",
    label: "Good",
    hint: "Clean recall",
    toneClass: "border-phase-2/50 hover:bg-phase-2/10",
  },
  {
    outcome: "easy",
    label: "Easy",
    hint: "Instant & confident",
    toneClass: "border-phase-1/50 hover:bg-phase-1/10",
  },
];

export function RevisionSession({
  items,
  intervals,
  onClose,
}: RevisionSessionProps) {
  const logRevision = useDSAStore((state) => state.logRevision);
  const pending = useDSAStore((state) => state.pending);

  const [queue] = useState<RevisionQueueItem[]>(items);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [confidence, setConfidence] = useState<number>(3);
  const [notes, setNotes] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [completedResults, setCompletedResults] = useState<
    Array<{ problemId: number; title: string; outcome: RevisionOutcome }>
  >([]);

  const current = queue[index] ?? null;
  const isFinished = index >= queue.length;

  useEffect(() => {
    if (isFinished) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [index, isFinished]);

  const schedulePreviews = useMemo(() => {
    if (!current) return null;
    const result: Record<RevisionOutcome, number> = {
      again: 1,
      hard: 1,
      good: 1,
      easy: 1,
    };
    for (const meta of OUTCOME_META) {
      result[meta.outcome] = computeNextRevisionSchedule({
        currentIntervalDays: current.progress.intervalDays,
        repetitionCount: current.progress.repetitionCount,
        easeFactor: current.progress.easeFactor,
        outcome: meta.outcome,
        intervals,
      }).intervalDays;
    }
    return result;
  }, [current, intervals]);

  async function handleGrade(outcome: RevisionOutcome) {
    if (!current || pending !== null) return;
    const durationMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    try {
      await logRevision({
        problemId: current.problem.id,
        outcome,
        durationMinutes,
        confidenceScore: confidence,
        notes: notes.trim(),
      });
      setCompletedResults((prev) => [
        ...prev,
        {
          problemId: current.problem.id,
          title: current.problem.title,
          outcome,
        },
      ]);
      setIndex((prev) => prev + 1);
      setRevealed(false);
      setConfidence(3);
      setNotes("");
      setElapsedSeconds(0);
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to save revision.");
    }
  }

  const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const secs = String(elapsedSeconds % 60).padStart(2, "0");

  return (
    <section
      aria-label="Active revision session"
      className="rounded-sm border border-hairline-strong bg-panel p-5 md:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
        <div className="flex items-center gap-3">
          <Badge variant="phase-1">Revision session</Badge>
          <span className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
            {isFinished
              ? `${completedResults.length} reviewed`
              : `Card ${index + 1} of ${queue.length}`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {!isFinished && (
            <span className="inline-flex items-center gap-1.5 font-mono text-micro text-ink-muted tabular-nums">
              <ClockIcon className="size-3.5" aria-hidden="true" />
              {mins}:{secs}
            </span>
          )}
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            <XIcon className="size-4" aria-hidden="true" />
            End session
          </Button>
        </div>
      </div>

      {isFinished || !current ? (
        <div className="py-8">
          <div className="flex items-center gap-2 text-phase-1">
            <CheckCircle2Icon className="size-5" aria-hidden="true" />
            <h3 className="font-display text-title-sm font-semibold text-ink">
              Session complete
            </h3>
          </div>
          <p className="mt-2 font-sans text-body text-ink-muted">
            Reviewed {completedResults.length} problem
            {completedResults.length === 1 ? "" : "s"}. Next review dates have been
            updated using your spaced-repetition intervals.
          </p>
          <ul className="mt-5 divide-y divide-hairline border-y border-hairline">
            {completedResults.map((item) => (
              <li
                key={item.problemId}
                className="flex items-center justify-between py-2.5 text-body"
              >
                <span className="font-sans text-ink">
                  #{item.problemId} · {item.title}
                </span>
                <Badge variant="outline">{item.outcome}</Badge>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex justify-end">
            <Button type="button" onClick={onClose}>
              Return to queue
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={phaseBadgeVariant(current.problem.phaseOrder)}>
                  Phase {String(current.problem.phaseOrder).padStart(2, "0")}
                </Badge>
                <Badge variant="outline">{current.problem.difficulty}</Badge>
                <Badge variant="secondary">{current.problem.pattern}</Badge>
                {current.daysOverdue > 0 && (
                  <Badge variant="destructive">
                    {current.daysOverdue}d overdue
                  </Badge>
                )}
              </div>
              <h3 className="mt-3 font-display text-title-sm font-semibold tracking-[-0.02em] text-ink">
                #{current.problem.id} · {current.problem.title}
              </h3>
              <p className="mt-1 font-mono text-micro text-ink-subtle uppercase">
                Reviews: {current.progress.revisionCount} · Ease:{" "}
                {current.progress.easeFactor.toFixed(2)} · Current interval:{" "}
                {current.progress.intervalDays}d
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={current.problem.url}
                target="_blank"
                rel="noreferrer"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Problem link
                <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
              </a>
              <Link
                href={`/dsa/practice?problem=${current.problem.id}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Open in practice
              </Link>
            </div>
          </div>

          <div className="rounded-sm border border-hairline bg-raised p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                Active recall check
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRevealed((prev) => !prev)}
              >
                {revealed ? (
                  <>
                    <EyeOffIcon className="size-3.5" aria-hidden="true" />
                    Hide insight
                  </>
                ) : (
                  <>
                    <EyeIcon className="size-3.5" aria-hidden="true" />
                    Reveal insight & notes
                  </>
                )}
              </Button>
            </div>

            {revealed ? (
              <div className="mt-4 space-y-4 border-t border-hairline pt-4">
                <div>
                  <p className="font-mono text-micro text-ink-subtle uppercase">
                    Key insight
                  </p>
                  <p className="mt-1 font-sans text-body text-ink">
                    {current.problem.keyInsight}
                  </p>
                </div>
                <div>
                  <p className="font-mono text-micro text-ink-subtle uppercase">
                    Approach steps
                  </p>
                  <ol className="mt-1 list-inside list-decimal space-y-1 font-sans text-body text-ink-muted">
                    {current.problem.approachSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
                <p className="font-mono text-micro text-ink-subtle">
                  Optimal: {current.problem.optimalTime} time ·{" "}
                  {current.problem.optimalSpace} space
                </p>
                {current.progress.personalNotes && (
                  <div className="rounded-sm border border-hairline bg-panel p-3">
                    <p className="font-mono text-micro text-ink-subtle uppercase">
                      Your saved notes
                    </p>
                    <p className="mt-1 whitespace-pre-wrap font-sans text-body text-ink-muted">
                      {current.progress.personalNotes}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-3 font-sans text-body text-ink-muted">
                Recall the core invariant, data structure, and time/space complexity before
                revealing the solution insight.
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                Confidence (1–5)
              </p>
              <div className="mt-2 flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <Button
                    key={score}
                    type="button"
                    size="sm"
                    variant={confidence === score ? "default" : "outline"}
                    onClick={() => setConfidence(score)}
                  >
                    {score}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <label
                htmlFor="revision-session-notes"
                className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase"
              >
                Session recall notes (optional)
              </label>
              <Textarea
                id="revision-session-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="What tripped you up or clicked faster this time?"
                className="mt-2"
              />
            </div>
          </div>

          <div>
            <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
              Grade recall
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {OUTCOME_META.map((meta) => (
                <button
                  key={meta.outcome}
                  type="button"
                  disabled={pending !== null}
                  onClick={() => void handleGrade(meta.outcome)}
                  className={cn(
                    "flex flex-col items-start rounded-sm border bg-raised p-3 text-left transition-colors disabled:opacity-50",
                    meta.toneClass,
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-mono text-caption font-semibold text-ink">
                      {meta.label}
                    </span>
                    <span className="font-mono text-micro text-ink-subtle">
                      {schedulePreviews?.[meta.outcome] ?? 1}d
                    </span>
                  </div>
                  <span className="mt-1 font-sans text-micro text-ink-muted">
                    {meta.hint}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function EmptyRevisionAction({ onReset }: { onReset?: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onReset}>
      <RotateCcwIcon className="size-3.5" aria-hidden="true" />
      Reset filters
    </Button>
  );
}
