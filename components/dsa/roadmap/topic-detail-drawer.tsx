"use client";

import Link from "next/link";
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  ClockIcon,
  XIcon,
} from "lucide-react";

import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { dsaProblemById } from "@/content/dsa";
import { getProblemProgress, isProblemSolved } from "@/lib/dsa/progress";
import { phaseBadgeVariant, phaseColorVar } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import {
  getPhaseProblems,
  sequenceBadgeLabel,
  type TopicSequenceEntry,
} from "./sequence";

type TopicDetailDrawerProps = {
  entry: TopicSequenceEntry | null;
  onClose: () => void;
};

export function TopicDetailDrawer({ entry, onClose }: TopicDetailDrawerProps) {
  const snapshot = useDSAStore((state) => state.snapshot);

  if (!entry) return null;

  const { topic, phase, state, progress, lessonCompleted, prerequisites } = entry;
  const phaseAccent = phaseColorVar(phase.order);
  const badgeVariant = phaseBadgeVariant(phase.order);
  const lessonProgress = snapshot.lessons[phase.lesson.id];
  const checkedSections = lessonProgress?.completedSections.length ?? 0;
  const phaseProblems = getPhaseProblems(phase, dsaProblemById);

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex flex-col">
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-hairline-strong sm:hidden" />

        <header className="shrink-0 border-b border-hairline px-5 pt-5 pb-5 md:px-7 md:pt-7">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={badgeVariant}>
                Phase {String(phase.order).padStart(2, "0")}
              </Badge>
              <Badge variant={state === "current" ? badgeVariant : "outline"}>
                {sequenceBadgeLabel(state)}
              </Badge>
              {topic.estimatedMinutes ? (
                <span className="inline-flex items-center gap-1 font-mono text-micro tracking-[0.08em] text-ink-subtle uppercase">
                  <ClockIcon className="size-3" aria-hidden="true" />
                  {topic.estimatedMinutes}m
                </span>
              ) : null}
            </div>
            <SheetClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close topic drawer"
                />
              }
            >
              <XIcon />
            </SheetClose>
          </div>

          <SheetHeader className="mt-4">
            <SheetTitle className="text-balance">{topic.title}</SheetTitle>
            <SheetDescription>{topic.summary}</SheetDescription>
          </SheetHeader>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={`/dsa/topics/${topic.id}`}
              onClick={onClose}
              className={cn(buttonVariants({ size: "sm" }), "gap-2")}
            >
              <BookOpenIcon className="size-3.5" aria-hidden="true" />
              Open 15-Section Lesson
              <ArrowRightIcon className="size-3.5" aria-hidden="true" />
            </Link>
            <Link
              href={`/dsa/visualizers?v=${topic.visualizerId ?? phase.visualizerId}`}
              onClick={onClose}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Visualizer
            </Link>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 md:px-7">
          <section className="rounded-sm border border-hairline bg-canvas p-4">
            <div className="flex items-center justify-between gap-3 font-mono text-micro tracking-[0.08em] uppercase">
              <span className="text-ink-subtle">Topic progress</span>
              <span className="text-ink tabular-nums">
                {progress.problemsTotal > 0
                  ? `${progress.problemsSolved}/${progress.problemsTotal} problems`
                  : lessonCompleted
                    ? "Lesson complete"
                    : "Lesson pending"}
              </span>
            </div>
            <ProgressBar
              value={progress.percent}
              label={`${topic.title} progress`}
              accent={phaseAccent}
              trackClassName="mt-2"
            />
            <p className="mt-2 font-mono text-micro text-ink-subtle">
              Lesson checklist: {checkedSections}/15 sections checked
            </p>
          </section>

          {prerequisites.length > 0 ? (
            <section>
              <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                Recommended prerequisites (non-blocking)
              </h3>
              <ul className="mt-2 space-y-1.5">
                {prerequisites.map((prereq) => (
                  <li
                    key={prereq}
                    className="flex items-start gap-2 text-caption text-ink-muted"
                  >
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-hairline-strong" />
                    <span>{prereq}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
              Subtopics ({topic.subtopics.length})
            </h3>
            <ul className="mt-2 divide-y divide-hairline rounded-sm border border-hairline bg-canvas">
              {topic.subtopics.map((sub) => (
                <li key={sub.id} className="px-3.5 py-2.5">
                  <p className="font-sans text-caption font-medium text-ink">
                    {sub.order}. {sub.title}
                  </p>
                  {sub.summary ? (
                    <p className="mt-0.5 text-micro leading-relaxed text-ink-muted">
                      {sub.summary}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          {phaseProblems.length > 0 ? (
            <section>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                  Phase {String(phase.order).padStart(2, "0")} problems ({phaseProblems.length})
                </h3>
                <Link
                  href={`/dsa/practice?phase=${phase.order}`}
                  onClick={onClose}
                  className="font-mono text-micro text-track-accent underline-offset-4 hover:underline"
                >
                  View in Practice
                </Link>
              </div>
              <ul className="mt-2 divide-y divide-hairline rounded-sm border border-hairline bg-canvas">
                {phaseProblems.map((problem) => {
                  const prog = getProblemProgress(snapshot, problem.id);
                  const solved = isProblemSolved(prog.status);
                  return (
                    <li
                      key={problem.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <CheckCircle2Icon
                          className={cn(
                            "size-3.5 shrink-0",
                            solved ? "text-success" : "text-ink-subtle/40",
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate text-caption text-ink">
                          #{problem.id} {problem.title}
                        </span>
                      </div>
                      <Badge variant="outline" className="shrink-0">
                        {problem.difficulty}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {topic.resources.length > 0 ? (
            <section>
              <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                References
              </h3>
              <ul className="mt-2 space-y-1.5">
                {topic.resources.map((res) => (
                  <li key={res.id}>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1.5 text-caption text-ink-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      <span>{res.title}</span>
                      <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
