"use client";

import Link from "next/link";
import {
  BookOpenIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ClockIcon,
} from "lucide-react";

import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { DSAPhase } from "@/content/dsa/schema";
import type { DSAPhaseProgressSummary } from "@/lib/dsa/progress";
import { phaseBadgeVariant, phaseColorVar } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { sequenceBadgeLabel, type TopicSequenceEntry } from "./sequence";

type DSAPhaseSectionProps = {
  phase: DSAPhase;
  summary: DSAPhaseProgressSummary;
  topicEntries: TopicSequenceEntry[];
  expanded: boolean;
  onToggleExpand: () => void;
  onSelectTopic: (topicId: string) => void;
};

export function DSAPhaseSection({
  phase,
  summary,
  topicEntries,
  expanded,
  onToggleExpand,
  onSelectTopic,
}: DSAPhaseSectionProps) {
  const phaseAccent = phaseColorVar(phase.order);
  const badgeVariant = phaseBadgeVariant(phase.order);
  const firstTopicId = phase.topics[0]?.id ?? phase.id;

  return (
    <section
      id={`dsa-phase-${phase.order}`}
      aria-labelledby={`phase-heading-${phase.id}`}
      style={
        {
          "--topic-accent": phaseAccent,
          "--topic-accent-contrast": "var(--phase-contrast)",
        } as React.CSSProperties
      }
      className="border-b border-hairline py-7 md:py-9"
    >
      <header className="grid gap-4 md:grid-cols-[56px_minmax(0,1fr)_260px] md:items-start md:gap-8">
        <p className="font-mono text-caption text-ink-subtle tabular-nums">
          {String(phase.order).padStart(2, "0")}
        </p>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={`phase-heading-${phase.id}`}
              className="font-display text-title-sm font-semibold tracking-[-0.025em] text-ink md:text-title"
            >
              {phase.title}
            </h2>
            {summary.lessonCompleted ? (
              <Badge variant={badgeVariant}>Lesson done</Badge>
            ) : null}
          </div>
          <p className="mt-1.5 max-w-2xl text-caption leading-relaxed text-ink-muted">
            {phase.subtitle}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onToggleExpand}
              aria-expanded={expanded}
              className="gap-1.5"
            >
              <ChevronDownIcon
                className={cn(
                  "size-3.5 transition-transform duration-150",
                  expanded ? "rotate-0" : "-rotate-90",
                )}
                aria-hidden="true"
              />
              {expanded ? "Hide topics" : `Show ${topicEntries.length} topics`}
            </Button>
            <Link
              href={`/dsa/topics/${firstTopicId}`}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "gap-1.5")}
            >
              <BookOpenIcon className="size-3.5" aria-hidden="true" />
              15-Section Lesson
            </Link>
          </div>
        </div>

        <div className="w-full max-w-sm md:justify-self-end">
          <div className="flex items-baseline justify-between gap-4 font-mono text-caption">
            <span className="text-ink tabular-nums">
              {summary.problemsTotal > 0
                ? `${summary.problemsSolved} / ${summary.problemsTotal} problems`
                : summary.lessonCompleted
                  ? "Foundations complete"
                  : `${phase.estimatedWeeks}w foundations`}
            </span>
            <span className="text-ink-subtle tabular-nums">
              {Math.round(summary.percent)}%
            </span>
          </div>
          <ProgressBar
            value={summary.percent}
            label={`${phase.title} progress`}
            accent={phaseAccent}
            trackClassName="mt-2"
          />
          <p className="mt-2 font-mono text-micro tracking-[0.08em] text-ink-subtle uppercase">
            {phase.estimatedWeeks}w est · {phase.topics.length} topics
          </p>
        </div>
      </header>

      {expanded ? (
        <ul className="mt-5 border-t border-hairline md:ml-20">
          {topicEntries.map((entry) => {
            const { topic, state, progress, prerequisites } = entry;
            const isCurrent = state === "current";
            const done = state === "completed";

            return (
              <li key={topic.id} className="border-b border-hairline last:border-b-0">
                <div
                  className={cn(
                    "group flex flex-col gap-3 border-l-2 border-l-transparent py-4 pr-2 pl-3 transition-colors duration-150 hover:bg-raised sm:flex-row sm:items-center sm:justify-between",
                    isCurrent && "border-l-[var(--topic-accent)] bg-panel/70",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTopic(topic.id)}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                  >
                    <span className="pt-0.5 font-mono text-caption text-ink-subtle tabular-nums">
                      {phase.order}.{topic.order}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {done ? (
                          <CheckIcon
                            className="size-4 shrink-0 text-[var(--topic-accent)]"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span className="font-display text-body-lg leading-tight font-semibold tracking-[-0.015em] text-ink">
                          {topic.title}
                        </span>
                        <Badge variant={isCurrent ? badgeVariant : "outline"}>
                          {sequenceBadgeLabel(state)}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-caption text-ink-muted">
                        {topic.summary}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-micro text-ink-subtle">
                        <span>{topic.subtopics.length} subtopics</span>
                        {progress.problemsTotal > 0 ? (
                          <span className="tabular-nums">
                            {progress.problemsSolved}/{progress.problemsTotal} problems
                          </span>
                        ) : null}
                        {topic.estimatedMinutes ? (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <ClockIcon className="size-3" aria-hidden="true" />
                            {topic.estimatedMinutes}m
                          </span>
                        ) : null}
                        {prerequisites.length > 0 ? (
                          <span className="truncate">
                            Prereq: {prerequisites[0]}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
                    <Link
                      href={`/dsa/topics/${topic.id}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Lesson
                    </Link>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Inspect ${topic.title}`}
                      onClick={() => onSelectTopic(topic.id)}
                    >
                      <ChevronRightIcon className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
