"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  PlayIcon,
  RepeatIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { toast } from "sonner";

import { RulerMark } from "@/components/empty-states/line-art";
import { TickingNumber } from "@/components/ticking-number";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  parseIntervalInput,
  resetRevisionIntervals,
  saveRevisionIntervals,
  useRevisionIntervals,
} from "@/components/dsa/revision/revision-preferences";
import { RevisionSession } from "@/components/dsa/revision/revision-session";
import { dsaCurriculum } from "@/content/dsa";
import { formatDate } from "@/lib/format";
import { getProblemProgress, isIndependentSolve } from "@/lib/dsa/progress";
import {
  buildRevisionQueue,
  type RevisionQueueItem,
} from "@/lib/dsa/revision";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";

type RevisionTab =
  | "pending"
  | "due"
  | "overdue"
  | "upcoming"
  | "completed"
  | "repeatedly_failed"
  | "with_hints"
  | "without_hints";

const TAB_LABELS: ReadonlyArray<{ id: RevisionTab; label: string }> = [
  { id: "pending", label: "Due + Overdue" },
  { id: "overdue", label: "Overdue" },
  { id: "due", label: "Due today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "repeatedly_failed", label: "Repeatedly failed" },
  { id: "with_hints", label: "Solved with hints" },
  { id: "without_hints", label: "Solved without hints" },
];

export function DSARevisionScreen() {
  const snapshot = useDSAStore((state) => state.snapshot);
  const intervals = useRevisionIntervals();

  const [activeTab, setActiveTab] = useState<RevisionTab>("pending");
  const [sessionItems, setSessionItems] = useState<RevisionQueueItem[] | null>(
    null,
  );
  const [showConfig, setShowConfig] = useState(false);
  const [intervalDraft, setIntervalDraft] = useState(() => intervals.join(", "));

  const queue = useMemo(
    () => buildRevisionQueue(dsaCurriculum.problems, snapshot),
    [snapshot],
  );

  const extraBuckets = useMemo(() => {
    const againCountByProblem = new Map<number, number>();
    for (const attempt of snapshot.revisionAttempts) {
      if (attempt.outcome === "again") {
        againCountByProblem.set(
          attempt.problemId,
          (againCountByProblem.get(attempt.problemId) ?? 0) + 1,
        );
      }
    }

    const repeatedlyFailed: RevisionQueueItem[] = [];
    const withHints: RevisionQueueItem[] = [];
    const withoutHints: RevisionQueueItem[] = [];

    for (const problem of dsaCurriculum.problems) {
      const progress = getProblemProgress(snapshot, problem.id);
      if (progress.status === "unseen") continue;

      const agains = againCountByProblem.get(problem.id) ?? 0;
      const isRepeatedFailure =
        agains >= 2 ||
        progress.easeFactor <= 1.8 ||
        (progress.attemptCount >= 3 && !isIndependentSolve(progress.status));

      const baseItem: RevisionQueueItem = {
        problem,
        progress,
        bucket: "completed",
        daysOverdue: 0,
      };

      if (isRepeatedFailure) repeatedlyFailed.push(baseItem);
      if (progress.status === "solved_with_help") withHints.push(baseItem);
      if (isIndependentSolve(progress.status)) withoutHints.push(baseItem);
    }

    return { repeatedlyFailed, withHints, withoutHints };
  }, [snapshot]);

  const visibleItems: RevisionQueueItem[] = useMemo(() => {
    switch (activeTab) {
      case "pending":
        return [...queue.overdue, ...queue.due];
      case "overdue":
        return queue.overdue;
      case "due":
        return queue.due;
      case "upcoming":
        return queue.upcoming;
      case "completed":
        return queue.completed;
      case "repeatedly_failed":
        return extraBuckets.repeatedlyFailed;
      case "with_hints":
        return extraBuckets.withHints;
      case "without_hints":
        return extraBuckets.withoutHints;
    }
  }, [activeTab, extraBuckets, queue]);

  function handleSaveIntervals() {
    const parsed = parseIntervalInput(intervalDraft);
    if (!parsed) {
      toast.error(
        "Enter 1 to 10 comma-separated positive integers between 1 and 365.",
      );
      return;
    }
    saveRevisionIntervals(parsed);
    setIntervalDraft(parsed.join(", "));
    setShowConfig(false);
    toast.success(`Revision intervals saved (${parsed.join("d, ")}d).`);
  }

  const pendingItems = [...queue.overdue, ...queue.due];

  return (
    <div className="space-y-8 pt-6 md:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-8">
        <div>
          <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
            DSA / Spaced repetition
          </p>
          <h1 className="mt-3 font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] text-ink md:text-display">
            Revision queue<span className="text-phase-1">.</span>
          </h1>
          <p className="mt-4 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
            Reinforce solved problems before they fade. Active intervals:{" "}
            <span className="font-mono text-body text-ink">
              {intervals.map((d) => `${d}d`).join(" · ")}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setIntervalDraft(intervals.join(", "));
              setShowConfig((prev) => !prev);
            }}
          >
            <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
            Configure intervals
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={visibleItems.length === 0 && pendingItems.length === 0}
            onClick={() =>
              setSessionItems(
                pendingItems.length > 0 ? pendingItems : visibleItems,
              )
            }
          >
            <PlayIcon className="size-4" aria-hidden="true" />
            Start revision session
            {pendingItems.length > 0 ? ` (${pendingItems.length})` : ""}
          </Button>
        </div>
      </header>

      {showConfig && (
        <section
          aria-label="Configure revision intervals"
          className="rounded-sm border border-hairline bg-panel p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-mono text-caption tracking-[0.12em] text-ink uppercase">
                Spaced repetition intervals (days)
              </h2>
              <p className="mt-1 font-sans text-body text-ink-muted">
                Comma-separated day offsets used for Good / Easy progression.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  resetRevisionIntervals();
                  setIntervalDraft("1, 3, 7, 14, 30");
                  toast.success("Restored default intervals (1, 3, 7, 14, 30).");
                }}
              >
                Reset default
              </Button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Input
              value={intervalDraft}
              onChange={(e) => setIntervalDraft(e.target.value)}
              placeholder="1, 3, 7, 14, 30"
              aria-label="Revision intervals in days"
              className="max-w-xs font-mono"
            />
            <Button type="button" size="sm" onClick={handleSaveIntervals}>
              Save intervals
            </Button>
          </div>
        </section>
      )}

      {sessionItems && (
        <RevisionSession
          items={sessionItems}
          intervals={intervals}
          onClose={() => setSessionItems(null)}
        />
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Overdue
          </p>
          <p className="mt-3 font-mono text-title font-medium text-phase-4">
            <TickingNumber value={queue.overdue.length} />
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Due today
          </p>
          <p className="mt-3 font-mono text-title font-medium text-phase-5">
            <TickingNumber value={queue.due.length} />
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Upcoming
          </p>
          <p className="mt-3 font-mono text-title font-medium text-ink">
            <TickingNumber value={queue.upcoming.length} />
          </p>
        </div>
        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Total reviews
          </p>
          <p className="mt-3 font-mono text-title font-medium text-phase-1">
            <TickingNumber value={snapshot.revisionAttempts.length} />
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap gap-2 border-b border-hairline pb-4">
          {TAB_LABELS.map((tab) => {
            const count =
              tab.id === "pending"
                ? pendingItems.length
                : tab.id === "overdue"
                  ? queue.overdue.length
                  : tab.id === "due"
                    ? queue.due.length
                    : tab.id === "upcoming"
                      ? queue.upcoming.length
                      : tab.id === "completed"
                        ? queue.completed.length
                        : tab.id === "repeatedly_failed"
                          ? extraBuckets.repeatedlyFailed.length
                          : tab.id === "with_hints"
                            ? extraBuckets.withHints.length
                            : extraBuckets.withoutHints.length;
            return (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                variant={activeTab === tab.id ? "default" : "outline"}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
                <span className="ml-1 font-mono text-micro opacity-75">
                  {count}
                </span>
              </Button>
            );
          })}
        </div>

        {visibleItems.length === 0 ? (
          <Empty className="border border-hairline bg-panel py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <RulerMark className="size-10 text-ink-subtle" />
              </EmptyMedia>
              <EmptyTitle>No problems in this bucket</EmptyTitle>
              <EmptyDescription>
                Solve problems in Practice to schedule them into your spaced
                repetition queue.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                href="/dsa/practice"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Go to Practice
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          <div className="divide-y divide-hairline rounded-sm border border-hairline bg-panel">
            {visibleItems.map((item) => {
              const nextDate = item.progress.nextReviewAt
                ? formatDate(item.progress.nextReviewAt.slice(0, 10))
                : "Not scheduled";
              return (
                <div
                  key={item.problem.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={phaseBadgeVariant(item.problem.phaseOrder)}>
                        P{String(item.problem.phaseOrder).padStart(2, "0")}
                      </Badge>
                      <Badge variant="outline">{item.problem.difficulty}</Badge>
                      <Badge variant="secondary">{item.problem.pattern}</Badge>
                      {item.daysOverdue > 0 && (
                        <Badge variant="destructive">
                          {item.daysOverdue}d overdue
                        </Badge>
                      )}
                    </div>
                    <p className="mt-2 font-sans text-body font-medium text-ink">
                      #{item.problem.id} · {item.problem.title}
                    </p>
                    <p className="mt-1 font-mono text-micro text-ink-subtle uppercase">
                      Status: {item.progress.status.replaceAll("_", " ")} · Next:{" "}
                      {nextDate} · Interval: {item.progress.intervalDays}d ·
                      Ease: {item.progress.easeFactor.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSessionItems([item])}
                    >
                      <RepeatIcon className="size-3.5" aria-hidden="true" />
                      Review now
                    </Button>
                    <Link
                      href={`/dsa/practice?problem=${item.problem.id}`}
                      className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
                    >
                      Open
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
