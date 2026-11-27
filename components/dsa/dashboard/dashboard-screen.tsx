"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRightIcon, FlameIcon, PlayIcon } from "lucide-react";

import { DSADashboardCharts } from "@/components/dsa/dashboard/dashboard-charts";
import { RulerMark } from "@/components/empty-states/line-art";
import { TickingNumber } from "@/components/ticking-number";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { dsaCurriculum, dsaProblemById } from "@/content/dsa";
import {
  buildDSAHeatmap,
  calculateDSAStreak,
  calculateOverallProgress,
  getProblemProgress,
  isProblemSolved,
} from "@/lib/dsa/progress";
import { buildRevisionQueue } from "@/lib/dsa/revision";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";

const HEAT_LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-hairline",
  1: "bg-[color-mix(in_oklch,var(--track-accent)_25%,transparent)]",
  2: "bg-[color-mix(in_oklch,var(--track-accent)_48%,transparent)]",
  3: "bg-[color-mix(in_oklch,var(--track-accent)_75%,transparent)]",
  4: "bg-[var(--track-accent)]",
};

type DSADashboardScreenProps = {
  mode?: "dashboard" | "log";
};

export function DSADashboardScreen({
  mode = "dashboard",
}: DSADashboardScreenProps) {
  const snapshot = useDSAStore((state) => state.snapshot);

  const overall = useMemo(
    () => calculateOverallProgress(dsaCurriculum, snapshot),
    [snapshot],
  );
  const streak = useMemo(
    () => calculateDSAStreak(snapshot.dailyActivity),
    [snapshot.dailyActivity],
  );
  const heatmapWeeks = 16;
  const heatmap = useMemo(
    () => buildDSAHeatmap(snapshot.dailyActivity, new Date(), heatmapWeeks),
    [snapshot.dailyActivity],
  );
  const revisionQueue = useMemo(
    () => buildRevisionQueue(dsaCurriculum.problems, snapshot),
    [snapshot],
  );

  const totalHours = useMemo(() => {
    const mins = Object.values(snapshot.dailyActivity).reduce(
      (sum, entry) => sum + entry.minutesStudied,
      0,
    );
    return Math.round((mins / 60) * 10) / 10;
  }, [snapshot.dailyActivity]);

  const nextAction = useMemo(() => {
    if (revisionQueue.totalPending > 0) {
      return {
        eyebrow: "Pending spaced repetition",
        title: `${revisionQueue.totalPending} problem${revisionQueue.totalPending === 1 ? "" : "s"} due for review`,
        description:
          "Clear overdue and due cards first so recent patterns stay sharp.",
        href: "/dsa/revision",
        cta: "Start revision session",
      };
    }

    const nextLessonPhase = dsaCurriculum.phases.find(
      (phase) => snapshot.lessons[phase.lesson.id]?.completed !== true,
    );
    const nextProblem = dsaCurriculum.problems.find(
      (problem) => !isProblemSolved(getProblemProgress(snapshot, problem.id).status),
    );

    if (nextProblem) {
      return {
        eyebrow: `Next problem · Phase ${String(nextProblem.phaseOrder).padStart(2, "0")}`,
        title: `#${nextProblem.id} · ${nextProblem.title}`,
        description: `${nextProblem.difficulty} · ${nextProblem.pattern}. ${nextProblem.keyInsight}`,
        href: `/dsa/practice?problem=${nextProblem.id}`,
        cta: "Solve problem",
      };
    }

    if (nextLessonPhase) {
      return {
        eyebrow: `Next lesson · Phase ${String(nextLessonPhase.order).padStart(2, "0")}`,
        title: nextLessonPhase.lesson.title,
        description: nextLessonPhase.summary,
        href: "/dsa/roadmap",
        cta: "Open roadmap",
      };
    }

    return {
      eyebrow: "Curriculum complete",
      title: "Test yourself in Mock Interview Mode",
      description:
        "All 180 problems are solved. Run timed mock sessions to keep interview pace sharp.",
      href: "/dsa/analytics",
      cta: "Open mock interviews",
    };
  }, [revisionQueue.totalPending, snapshot]);

  const columns = useMemo(
    () =>
      Array.from({ length: heatmapWeeks }, (_, week) =>
        heatmap.slice(week * 7, week * 7 + 7),
      ),
    [heatmap],
  );

  const recentFeed = useMemo(() => {
    const attemptItems = snapshot.problemAttempts.map((a) => {
      const prob = dsaProblemById.get(a.problemId);
      return {
        id: `attempt-${a.id}`,
        at: a.attemptedAt,
        kind: a.passedAllTests ? "Solved" : "Attempted",
        title: prob ? `#${prob.id} · ${prob.title}` : `Problem #${a.problemId}`,
        meta: `${a.durationMinutes}m · ${a.usedHint ? "with hint" : "no hint"}`,
      };
    });
    const revItems = snapshot.revisionAttempts.map((r) => {
      const prob = dsaProblemById.get(r.problemId);
      return {
        id: `rev-${r.id}`,
        at: r.reviewedAt,
        kind: `Review (${r.outcome})`,
        title: prob ? `#${prob.id} · ${prob.title}` : `Problem #${r.problemId}`,
        meta: `${r.durationMinutes}m · confidence ${r.confidenceScore}/5`,
      };
    });
    return [...attemptItems, ...revItems]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, mode === "log" ? 25 : 10);
  }, [mode, snapshot.problemAttempts, snapshot.revisionAttempts]);

  return (
    <div className="space-y-8 pt-6 md:pt-10">
      <header className="border-b border-hairline pb-8">
        <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
          {mode === "log" ? "DSA / Activity log" : "DSA / Dashboard"}
        </p>
        <h1 className="mt-3 font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] text-ink md:text-display">
          {mode === "log" ? "Study log" : "DSA command center"}
          <span className="text-phase-1">.</span>
        </h1>
        <p className="mt-4 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
          Live metrics across all 19 phases, 180 problems, spaced repetition
          reviews, and daily study streaks.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Problems solved
          </p>
          <p className="mt-3 flex items-baseline gap-1.5 font-mono text-title font-medium text-ink">
            <TickingNumber value={overall.problems.solved} />
            <span className="text-label text-ink-subtle">
              / {overall.problems.total}
            </span>
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            E {overall.problems.byDifficulty.Easy.solved} · M{" "}
            {overall.problems.byDifficulty.Medium.solved} · H{" "}
            {overall.problems.byDifficulty.Hard.solved}
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Current streak
          </p>
          <p className="mt-3 flex items-baseline gap-1.5 font-mono text-title font-medium text-phase-1">
            <FlameIcon className="size-4 self-center" aria-hidden="true" />
            <TickingNumber value={streak.currentStreak} />
            <span className="text-label text-ink-subtle">DAYS</span>
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            Best: {streak.longestStreak}d · {streak.activeDaysTotal} active days
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Lessons & phases
          </p>
          <p className="mt-3 flex items-baseline gap-1.5 font-mono text-title font-medium text-ink">
            <TickingNumber value={overall.lessonsCompleted} />
            <span className="text-label text-ink-subtle">
              / {overall.lessonsTotal} lessons
            </span>
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            {overall.phasesCompleted} / {overall.phasesTotal} phases complete
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Study time
          </p>
          <p className="mt-3 flex items-baseline gap-1.5 font-mono text-title font-medium text-ink">
            <TickingNumber value={totalHours} decimals={1} />
            <span className="text-label text-ink-subtle">HRS</span>
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            {revisionQueue.totalPending} revisions pending
          </p>
        </div>
      </section>

      <section className="rounded-sm border border-hairline-strong bg-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-micro tracking-[0.14em] text-phase-1 uppercase">
              Next action · {nextAction.eyebrow}
            </p>
            <h2 className="mt-1.5 font-display text-title-sm font-semibold text-ink">
              {nextAction.title}
            </h2>
            <p className="mt-1 max-w-2xl font-sans text-body text-ink-muted">
              {nextAction.description}
            </p>
          </div>
          <Link
            href={nextAction.href}
            className={cn(buttonVariants({ size: "sm" }))}
          >
            <PlayIcon className="size-3.5" aria-hidden="true" />
            {nextAction.cta}
            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section className="rounded-sm border border-hairline bg-panel p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
            Activity heatmap · last {heatmapWeeks} weeks
          </h2>
          <span className="font-mono text-micro text-ink-subtle uppercase">
            {streak.activeDaysTotal} active days recorded
          </span>
        </div>

        <div className="mt-4 overflow-x-auto pb-2">
          <div className="inline-flex gap-1.5">
            {columns.map((column, colIdx) => (
              <div key={colIdx} className="flex flex-col gap-1.5">
                {column.map((day) => (
                  <div
                    key={day.date}
                    title={`${day.label} (${day.date}): ${day.count} actions, ${day.minutesStudied}m`}
                    aria-label={`${day.date}: ${day.count} actions`}
                    className={cn(
                      "size-3.5 rounded-xs transition-colors",
                      HEAT_LEVEL_CLASSES[day.level],
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-micro text-ink-subtle">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={cn("size-3 rounded-xs", HEAT_LEVEL_CLASSES[lvl])}
            />
          ))}
          <span>More</span>
        </div>
      </section>

      <DSADashboardCharts curriculum={dsaCurriculum} snapshot={snapshot} />

      <section className="rounded-sm border border-hairline bg-panel p-5">
        <div className="flex items-center justify-between gap-2 border-b border-hairline pb-3">
          <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
            Recent activity log
          </h2>
          {mode === "dashboard" && (
            <Link
              href="/dsa/log"
              className="font-mono text-micro text-ink-muted hover:text-ink"
            >
              View full log →
            </Link>
          )}
        </div>

        {recentFeed.length === 0 ? (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <RulerMark className="size-9 text-ink-subtle" />
              </EmptyMedia>
              <EmptyTitle>No activity logged yet</EmptyTitle>
              <EmptyDescription>
                Attempt a problem or complete a revision to populate your study
                ledger.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                href="/dsa/practice"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Start practicing
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          <ul className="divide-y divide-hairline">
            {recentFeed.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <Badge variant="outline">{entry.kind}</Badge>
                  <span className="font-sans text-body text-ink">
                    {entry.title}
                  </span>
                </div>
                <span className="font-mono text-micro text-ink-subtle">
                  {entry.meta} · {entry.at.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
