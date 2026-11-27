"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRightIcon, FlameIcon } from "lucide-react";

import { ProgressRing } from "@/components/progress-ring";
import { TickingNumber } from "@/components/ticking-number";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dsaCurriculum } from "@/content/dsa";
import { calculateDSAStreak, calculateOverallProgress } from "@/lib/dsa/progress";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import { DSAPhaseSection } from "./dsa-phase-section";
import { DSARoadmapGraph } from "./dsa-roadmap-graph";
import { buildRoadmapSequence } from "./sequence";
import { TopicDetailDrawer } from "./topic-detail-drawer";

export function DSARoadmapScreen() {
  const snapshot = useDSAStore((state) => state.snapshot);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") === "graph" ? "graph" : "list";

  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  const overall = useMemo(
    () => calculateOverallProgress(dsaCurriculum, snapshot),
    [snapshot],
  );
  const streak = useMemo(
    () => calculateDSAStreak(snapshot.dailyActivity),
    [snapshot.dailyActivity],
  );
  const sequence = useMemo(
    () => buildRoadmapSequence(dsaCurriculum, snapshot),
    [snapshot],
  );

  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    const activePhaseId = sequence.currentEntry?.phase.id ?? "phase-0";
    for (const phase of dsaCurriculum.phases) {
      initial[phase.id] = phase.id === activePhaseId || phase.order <= 1;
    }
    return initial;
  });

  const selectedEntry = selectedTopicId
    ? (sequence.entriesByTopicId.get(selectedTopicId) ?? null)
    : null;

  const setView = (nextView: "list" | "graph") => {
    const target = nextView === "graph" ? `${pathname}?view=graph` : pathname;
    router.replace(target, { scroll: false });
  };

  const setAllExpanded = (open: boolean) => {
    const next: Record<string, boolean> = {};
    for (const phase of dsaCurriculum.phases) {
      next[phase.id] = open;
    }
    setExpandedPhases(next);
  };

  return (
    <div className="pt-8 md:pt-12">
      <section className="grid gap-10 border-b border-hairline pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
        <div>
          <h1 className="max-w-3xl font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] text-balance md:text-display">
            DSA &amp; Algorithms roadmap<span className="text-track-accent">.</span>
          </h1>
          <p className="mt-4 font-mono text-micro tracking-[0.16em] text-track-accent uppercase">
            Field manual / 19 phases (00–18) / 180 curated problems
          </p>
          <p className="mt-5 max-w-xl font-sans text-body-lg leading-relaxed text-ink-muted">
            Structured progression from Python &amp; asymptotic foundations through arrays,
            trees, graphs, dynamic programming, and tries. Study any phase freely—prerequisites
            guide sequence without locking access.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {sequence.currentEntry ? (
              <Link
                href={`/dsa/topics/${sequence.currentEntry.topic.id}`}
                className={cn(buttonVariants({ size: "default" }), "gap-2")}
              >
                <span>
                  Continue Learning: Phase{" "}
                  {String(sequence.currentEntry.phase.order).padStart(2, "0")}
                </span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href="/dsa/practice"
                className={cn(buttonVariants({ size: "default" }), "gap-2")}
              >
                <span>Review 180 Practice Problems</span>
                <ArrowRightIcon className="size-4" aria-hidden="true" />
              </Link>
            )}
            <Link
              href="/dsa/practice"
              className={buttonVariants({ variant: "outline", size: "default" })}
            >
              Practice Tracker
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-1.5">
            {dsaCurriculum.phases.map((phase) => (
              <a
                key={phase.id}
                href={`#dsa-phase-${phase.order}`}
                onClick={() =>
                  setExpandedPhases((prev) => ({ ...prev, [phase.id]: true }))
                }
              >
                <Badge variant={phaseBadgeVariant(phase.order)}>
                  {String(phase.order).padStart(2, "0")}
                </Badge>
              </a>
            ))}
          </div>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-5">
          <div className="flex items-start justify-between gap-6">
            <div>
              <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
                Overall mastery
              </p>
              <p className="mt-3 flex items-baseline gap-1 font-mono text-[3.25rem] leading-none font-medium tracking-[-0.07em] text-ink">
                <TickingNumber value={overall.percent} />
                <span className="text-title text-ink-subtle">%</span>
              </p>
            </div>
            <ProgressRing
              value={overall.percent}
              label="Overall DSA progress"
              size={54}
              accent="var(--track-accent)"
            />
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-hairline pt-4 font-mono text-micro tracking-[0.08em] uppercase">
            <div>
              <p className="text-ink-subtle">Problems</p>
              <p className="mt-1 text-caption text-ink tabular-nums">
                {overall.problems.solved}/{overall.problems.total}
              </p>
            </div>
            <div>
              <p className="text-ink-subtle">Lessons</p>
              <p className="mt-1 text-caption text-ink tabular-nums">
                {overall.lessonsCompleted}/{overall.lessonsTotal}
              </p>
            </div>
            <div className="text-right">
              <p className="text-ink-subtle">Streak</p>
              <p className="mt-1 inline-flex items-center justify-end gap-1 text-caption text-ink tabular-nums">
                <FlameIcon className="size-3.5 text-track-accent" aria-hidden="true" />
                {streak.currentStreak}d
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-col gap-3 border-b border-hairline py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-mono text-micro tracking-[0.1em] text-ink-subtle uppercase">
          Curriculum / {overall.phasesCompleted} of {overall.phasesTotal} phases complete
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {view === "list" ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAllExpanded(true)}
              >
                Expand all
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAllExpanded(false)}
              >
                Collapse all
              </Button>
            </>
          ) : null}
          <ToggleGroup
            value={[view]}
            onValueChange={(next) => {
              const v = next[0];
              if (v === "list" || v === "graph") setView(v);
            }}
            aria-label="Roadmap view"
          >
            <ToggleGroupItem
              value="list"
              variant="outline"
              size="sm"
              className={cn(
                view === "list"
                  ? "border-hairline-strong bg-raised text-ink"
                  : "border-hairline",
              )}
            >
              List
            </ToggleGroupItem>
            <ToggleGroupItem
              value="graph"
              variant="outline"
              size="sm"
              className={cn(
                view === "graph"
                  ? "border-hairline-strong bg-raised text-ink"
                  : "border-hairline",
              )}
            >
              Map
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {view === "graph" ? (
        <DSARoadmapGraph
          phases={dsaCurriculum.phases}
          sequence={sequence}
          onSelectTopic={setSelectedTopicId}
        />
      ) : (
        <div>
          {dsaCurriculum.phases.map((phase) => {
            const summary = sequence.phaseSummaries.get(phase.id);
            if (!summary) return null;
            const topicEntries = phase.topics
              .map((t) => sequence.entriesByTopicId.get(t.id))
              .filter((e): e is NonNullable<typeof e> => Boolean(e));

            return (
              <DSAPhaseSection
                key={phase.id}
                phase={phase}
                summary={summary}
                topicEntries={topicEntries}
                expanded={Boolean(expandedPhases[phase.id])}
                onToggleExpand={() =>
                  setExpandedPhases((prev) => ({
                    ...prev,
                    [phase.id]: !prev[phase.id],
                  }))
                }
                onSelectTopic={setSelectedTopicId}
              />
            );
          })}
        </div>
      )}

      <TopicDetailDrawer
        entry={selectedEntry}
        onClose={() => setSelectedTopicId(null)}
      />
    </div>
  );
}
