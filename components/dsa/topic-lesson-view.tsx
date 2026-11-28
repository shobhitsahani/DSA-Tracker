"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  EyeIcon,
} from "lucide-react";
import { toast } from "sonner";

import { isAuthRequiredError } from "@/components/auth/auth-provider";
import { DSAVisualizer } from "@/components/dsa/visualizers";
import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { dsaCurriculum, dsaProblemById } from "@/content/dsa";
import type { DSAPhase, DSATopic } from "@/content/dsa/schema";
import { getProblemProgress, isProblemSolved } from "@/lib/dsa/progress";
import { phaseBadgeVariant, phaseColorVar } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";

const LESSON_SECTIONS = [
  { id: "overview", number: "01", title: "Overview & Mental Model" },
  { id: "prerequisites", number: "02", title: "Prerequisites" },
  { id: "whenToUse", number: "03", title: "When to Use" },
  { id: "whenNotToUse", number: "04", title: "When Not to Use" },
  { id: "coreInvariants", number: "05", title: "Core Invariants" },
  { id: "visualWalkthrough", number: "06", title: "Visual Walkthrough" },
  { id: "pythonTemplate", number: "07", title: "Python 3 Template" },
  { id: "templateAnnotations", number: "08", title: "Line-by-Line Annotations" },
  { id: "complexityAnalysis", number: "09", title: "Complexity Analysis" },
  { id: "variants", number: "10", title: "Pattern Variants" },
  { id: "edgeCases", number: "11", title: "Edge Cases" },
  { id: "commonMistakes", number: "12", title: "Common Mistakes & Fixes" },
  { id: "interviewTips", number: "13", title: "Interview Tips" },
  { id: "practiceBridge", number: "14", title: "Practice Bridge" },
  { id: "summaryTakeaways", number: "15", title: "Summary Takeaways" },
] as const;

type TopicLessonViewProps = {
  phase: DSAPhase;
  topic: DSATopic;
};

export function TopicLessonView({ phase, topic }: TopicLessonViewProps) {
  const snapshot = useDSAStore((state) => state.snapshot);
  const pending = useDSAStore((state) => state.pending);
  const visitLesson = useDSAStore((state) => state.visitLesson);
  const setLessonCompleted = useDSAStore((state) => state.setLessonCompleted);
  const toggleLessonSection = useDSAStore((state) => state.toggleLessonSection);
  const saveLessonNotes = useDSAStore((state) => state.saveLessonNotes);

  const lesson = phase.lesson;
  const lessonProgress = snapshot.lessons[lesson.id];
  const completedSections = useMemo(
    () => new Set(lessonProgress?.completedSections ?? []),
    [lessonProgress?.completedSections],
  );
  const isCompleted = lessonProgress?.completed === true;
  const phaseAccent = phaseColorVar(phase.order);
  const badgeVariant = phaseBadgeVariant(phase.order);

  const [notesDraft, setNotesDraft] = useState(lessonProgress?.notes ?? "");
  const [revealedAssessments, setRevealedAssessments] = useState<Record<string, boolean>>(
    {},
  );
  const [copiedTemplate, setCopiedTemplate] = useState(false);
  const visitedRef = useRef<string | null>(null);

  useEffect(() => {
    if (visitedRef.current === lesson.id) return;
    if (pending !== null) return;
    visitedRef.current = lesson.id;
    void visitLesson(lesson.id, phase.order).catch(() => {
      // Non-fatal background visit tracking.
    });
  }, [lesson.id, phase.order, pending, visitLesson]);

  const prevPhase = dsaCurriculum.phases.find((p) => p.order === phase.order - 1) ?? null;
  const nextPhase = dsaCurriculum.phases.find((p) => p.order === phase.order + 1) ?? null;

  const phaseProblems = useMemo(
    () =>
      phase.problemIds
        .map((id) => dsaProblemById.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [phase.problemIds],
  );

  const selfAssessmentItems = useMemo(() => {
    const items: Array<{ id: string; prompt: string; answer: string }> = [];
    if (lesson.sections.coreInvariants[0]) {
      items.push({
        id: "invariant",
        prompt: `What core invariant must hold for ${phase.title}?`,
        answer: lesson.sections.coreInvariants[0],
      });
    }
    if (lesson.sections.whenNotToUse[0]) {
      items.push({
        id: "anti-pattern",
        prompt: "Name one signal that indicates you should NOT use this pattern.",
        answer: lesson.sections.whenNotToUse[0],
      });
    }
    if (lesson.sections.commonMistakes[0]) {
      items.push({
        id: "mistake",
        prompt: `How do you avoid: "${lesson.sections.commonMistakes[0].mistake}"?`,
        answer: lesson.sections.commonMistakes[0].fix,
      });
    }
    if (lesson.sections.edgeCases[0]) {
      items.push({
        id: "edge",
        prompt: "What critical edge case should you test before submitting?",
        answer: lesson.sections.edgeCases[0],
      });
    }
    return items;
  }, [lesson.sections, phase.title]);

  const checklistPercent = Math.round(
    (completedSections.size / LESSON_SECTIONS.length) * 100,
  );
  const isBusy = pending !== null;

  const handleToggleComplete = async () => {
    try {
      await setLessonCompleted(lesson.id, phase.order, !isCompleted);
      toast.success(
        !isCompleted ? "Lesson marked complete." : "Lesson marked incomplete.",
      );
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to update lesson status.");
    }
  };

  const handleToggleSection = async (sectionId: string) => {
    try {
      await toggleLessonSection(lesson.id, phase.order, sectionId);
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(
        err instanceof Error ? err.message : "Failed to update section checklist.",
      );
    }
  };

  const handleSaveNotes = async () => {
    try {
      await saveLessonNotes(lesson.id, phase.order, notesDraft);
      toast.success("Lesson notes saved.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to save lesson notes.");
    }
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(lesson.sections.pythonTemplate);
      setCopiedTemplate(true);
      toast.success("Python template copied.");
      window.setTimeout(() => setCopiedTemplate(false), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  return (
    <div className="pt-8 md:pt-12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
        <Link
          href="/dsa/roadmap"
          className="inline-flex items-center gap-2 font-mono text-micro tracking-[0.1em] text-ink-muted uppercase hover:text-ink"
        >
          <ArrowLeftIcon className="size-3.5" aria-hidden="true" />
          Back to DSA Roadmap
        </Link>

        <div className="flex items-center gap-2">
          {prevPhase?.topics[0] ? (
            <Link
              href={`/dsa/topics/${prevPhase.topics[0].id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Prev Phase
            </Link>
          ) : null}
          {nextPhase?.topics[0] ? (
            <Link
              href={`/dsa/topics/${nextPhase.topics[0].id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Next Phase
            </Link>
          ) : null}
        </div>
      </div>

      <header className="grid gap-6 border-b border-hairline py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={badgeVariant}>
              Phase {String(phase.order).padStart(2, "0")}
            </Badge>
            <span className="inline-flex items-center gap-1 font-mono text-micro tracking-[0.08em] text-ink-subtle uppercase">
              <ClockIcon className="size-3" aria-hidden="true" />
              {lesson.estimatedMinutes}m read
            </span>
            {isCompleted ? <Badge variant={badgeVariant}>Completed</Badge> : null}
          </div>

          <h1 className="mt-4 font-display text-display-sm leading-[1.02] font-semibold tracking-[-0.035em] text-balance text-ink">
            {lesson.title}
          </h1>
          <p className="mt-3 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
            {topic.summary}
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <div className="flex items-center justify-between gap-2 font-mono text-micro tracking-[0.08em] uppercase">
            <span className="text-ink-subtle">Section checklist</span>
            <span className="text-ink tabular-nums">
              {completedSections.size} / {LESSON_SECTIONS.length} ({checklistPercent}%)
            </span>
          </div>
          <ProgressBar
            value={checklistPercent}
            label="Lesson section checklist progress"
            accent={phaseAccent}
            trackClassName="mt-2"
          />
          <Button
            type="button"
            variant={isCompleted ? "outline" : "default"}
            size="sm"
            disabled={isBusy}
            onClick={handleToggleComplete}
            className="mt-4 w-full gap-2"
          >
            <CheckIcon className="size-4" aria-hidden="true" />
            {isCompleted ? "Completed (Click to Undo)" : "Mark Lesson Complete"}
          </Button>
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-32 rounded-sm border border-hairline bg-panel p-4">
            <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
              15-Section Index
            </p>
            <ul className="mt-3 space-y-1">
              {LESSON_SECTIONS.map((sec) => {
                const checked = completedSections.has(sec.id);
                return (
                  <li key={sec.id}>
                    <a
                      href={`#section-${sec.id}`}
                      className="flex items-center justify-between gap-2 rounded-xs px-2 py-1.5 text-micro text-ink-muted transition-colors hover:bg-raised hover:text-ink"
                    >
                      <span className="truncate">
                        <span className="mr-1.5 font-mono text-ink-subtle">
                          {sec.number}
                        </span>
                        {sec.title}
                      </span>
                      {checked ? (
                        <CheckCircle2Icon
                          className="size-3.5 shrink-0 text-success"
                          aria-hidden="true"
                        />
                      ) : null}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        <div className="min-w-0 space-y-8">
          <section className="rounded-sm border border-hairline bg-panel p-4 md:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-micro tracking-[0.12em] text-track-accent uppercase">
                  Interactive Visualizer
                </p>
                <h2 className="font-display text-title-sm font-semibold text-ink">
                  {phase.title} Lab
                </h2>
              </div>
              <Link
                href={`/dsa/visualizers?v=${lesson.visualizerId}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Open in Visualizers Hub
              </Link>
            </div>
            <DSAVisualizer visualizerId={lesson.visualizerId} />
          </section>

          <LessonSectionCard
            id="overview"
            number="01"
            title="Overview & Mental Model"
            checked={completedSections.has("overview")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("overview")}
          >
            <p className="text-body leading-relaxed whitespace-pre-line text-ink-muted">
              {lesson.sections.overview}
            </p>
          </LessonSectionCard>

          <LessonSectionCard
            id="prerequisites"
            number="02"
            title="Prerequisites"
            checked={completedSections.has("prerequisites")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("prerequisites")}
          >
            <BulletList
              items={lesson.sections.prerequisites}
              emptyText="No prior prerequisites."
            />
          </LessonSectionCard>

          <div className="grid gap-6 md:grid-cols-2">
            <LessonSectionCard
              id="whenToUse"
              number="03"
              title="When to Use"
              checked={completedSections.has("whenToUse")}
              disabled={isBusy}
              onToggle={() => handleToggleSection("whenToUse")}
            >
              <BulletList items={lesson.sections.whenToUse} />
            </LessonSectionCard>

            <LessonSectionCard
              id="whenNotToUse"
              number="04"
              title="When Not to Use"
              checked={completedSections.has("whenNotToUse")}
              disabled={isBusy}
              onToggle={() => handleToggleSection("whenNotToUse")}
            >
              <BulletList items={lesson.sections.whenNotToUse} />
            </LessonSectionCard>
          </div>

          <LessonSectionCard
            id="coreInvariants"
            number="05"
            title="Core Invariants"
            checked={completedSections.has("coreInvariants")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("coreInvariants")}
          >
            <BulletList items={lesson.sections.coreInvariants} />
          </LessonSectionCard>

          <LessonSectionCard
            id="visualWalkthrough"
            number="06"
            title="Visual Walkthrough"
            checked={completedSections.has("visualWalkthrough")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("visualWalkthrough")}
          >
            <p className="font-mono text-caption leading-relaxed whitespace-pre-line text-ink-muted">
              {lesson.sections.visualWalkthrough}
            </p>
          </LessonSectionCard>

          <LessonSectionCard
            id="pythonTemplate"
            number="07"
            title="Python 3 Template"
            checked={completedSections.has("pythonTemplate")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("pythonTemplate")}
          >
            <div className="flex justify-end pb-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyTemplate}
                className="gap-1.5"
              >
                <CopyIcon className="size-3.5" aria-hidden="true" />
                {copiedTemplate ? "Copied" : "Copy template"}
              </Button>
            </div>
            <pre className="overflow-x-auto rounded-sm border border-hairline bg-canvas p-4 font-mono text-caption leading-relaxed text-ink">
              <code>{lesson.sections.pythonTemplate}</code>
            </pre>
          </LessonSectionCard>

          <LessonSectionCard
            id="templateAnnotations"
            number="08"
            title="Line-by-Line Annotations"
            checked={completedSections.has("templateAnnotations")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("templateAnnotations")}
          >
            <div className="divide-y divide-hairline rounded-sm border border-hairline bg-canvas">
              {lesson.sections.templateAnnotations.map((item, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 p-3.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]"
                >
                  <code className="font-mono text-micro text-track-accent">
                    {item.line}
                  </code>
                  <p className="text-caption text-ink-muted">{item.explanation}</p>
                </div>
              ))}
            </div>
          </LessonSectionCard>

          <LessonSectionCard
            id="complexityAnalysis"
            number="09"
            title="Complexity Analysis"
            checked={completedSections.has("complexityAnalysis")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("complexityAnalysis")}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-sm border border-hairline bg-canvas p-3.5">
                <p className="font-mono text-micro tracking-[0.1em] text-ink-subtle uppercase">
                  Time Complexity
                </p>
                <p className="mt-1 font-mono text-body font-medium text-ink">
                  {lesson.sections.complexityAnalysis.time}
                </p>
              </div>
              <div className="rounded-sm border border-hairline bg-canvas p-3.5">
                <p className="font-mono text-micro tracking-[0.1em] text-ink-subtle uppercase">
                  Space Complexity
                </p>
                <p className="mt-1 font-mono text-body font-medium text-ink">
                  {lesson.sections.complexityAnalysis.space}
                </p>
              </div>
            </div>
            <p className="mt-3 text-caption leading-relaxed text-ink-muted">
              {lesson.sections.complexityAnalysis.explanation}
            </p>
          </LessonSectionCard>

          <LessonSectionCard
            id="variants"
            number="10"
            title="Pattern Variants"
            checked={completedSections.has("variants")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("variants")}
          >
            <div className="space-y-3">
              {lesson.sections.variants.map((variant, idx) => (
                <div
                  key={idx}
                  className="rounded-sm border border-hairline bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-body font-semibold text-ink">
                      {variant.name}
                    </h3>
                    {variant.exampleProblemId ? (
                      <Link
                        href={`/dsa/practice?problem=${variant.exampleProblemId}`}
                        className="font-mono text-micro text-track-accent underline-offset-4 hover:underline"
                      >
                        Problem #{variant.exampleProblemId}
                      </Link>
                    ) : null}
                  </div>
                  <p className="mt-1 text-caption text-ink-muted">
                    {variant.description}
                  </p>
                </div>
              ))}
            </div>
          </LessonSectionCard>

          <LessonSectionCard
            id="edgeCases"
            number="11"
            title="Edge Cases"
            checked={completedSections.has("edgeCases")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("edgeCases")}
          >
            <BulletList items={lesson.sections.edgeCases} />
          </LessonSectionCard>

          <LessonSectionCard
            id="commonMistakes"
            number="12"
            title="Common Mistakes & Fixes"
            checked={completedSections.has("commonMistakes")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("commonMistakes")}
          >
            <div className="space-y-3">
              {lesson.sections.commonMistakes.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-sm border border-hairline bg-canvas p-3.5"
                >
                  <p className="font-sans text-caption font-medium text-danger">
                    Mistake: {item.mistake}
                  </p>
                  <p className="mt-1 font-sans text-caption text-ink-muted">
                    Fix: {item.fix}
                  </p>
                </div>
              ))}
            </div>
          </LessonSectionCard>

          <LessonSectionCard
            id="interviewTips"
            number="13"
            title="Interview Tips"
            checked={completedSections.has("interviewTips")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("interviewTips")}
          >
            <BulletList items={lesson.sections.interviewTips} />
          </LessonSectionCard>

          <LessonSectionCard
            id="practiceBridge"
            number="14"
            title="Practice Bridge"
            checked={completedSections.has("practiceBridge")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("practiceBridge")}
          >
            <p className="text-body leading-relaxed text-ink-muted">
              {lesson.sections.practiceBridge}
            </p>
            {phaseProblems.length > 0 ? (
              <div className="mt-4 divide-y divide-hairline rounded-sm border border-hairline bg-canvas">
                {phaseProblems.map((problem) => {
                  const prog = getProblemProgress(snapshot, problem.id);
                  const solved = isProblemSolved(prog.status);
                  return (
                    <div
                      key={problem.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <CheckCircle2Icon
                          className={cn(
                            "size-3.5 shrink-0",
                            solved ? "text-success" : "text-ink-subtle/40",
                          )}
                          aria-hidden="true"
                        />
                        <Link
                          href={`/dsa/practice?problem=${problem.id}`}
                          className="truncate text-caption font-medium text-ink underline-offset-4 hover:underline"
                        >
                          #{problem.id} {problem.title}
                        </Link>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{problem.difficulty}</Badge>
                        <a
                          href={problem.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          aria-label={`Open ${problem.title} on LeetCode`}
                          className="text-ink-subtle hover:text-ink"
                        >
                          <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </LessonSectionCard>

          <LessonSectionCard
            id="summaryTakeaways"
            number="15"
            title="Summary Takeaways"
            checked={completedSections.has("summaryTakeaways")}
            disabled={isBusy}
            onToggle={() => handleToggleSection("summaryTakeaways")}
          >
            <BulletList items={lesson.sections.summaryTakeaways} />
          </LessonSectionCard>

          {selfAssessmentItems.length > 0 ? (
            <section className="rounded-sm border border-hairline bg-panel p-5 md:p-6">
              <p className="font-mono text-micro tracking-[0.12em] text-track-accent uppercase">
                Interactive Self-Assessment
              </p>
              <h2 className="mt-1 font-display text-title-sm font-semibold text-ink">
                Check your understanding
              </h2>
              <div className="mt-4 space-y-3">
                {selfAssessmentItems.map((item) => {
                  const revealed = Boolean(revealedAssessments[item.id]);
                  return (
                    <div
                      key={item.id}
                      className="rounded-sm border border-hairline bg-canvas p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <p className="text-caption font-medium text-ink">{item.prompt}</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setRevealedAssessments((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          className="gap-1.5"
                        >
                          <EyeIcon className="size-3.5" aria-hidden="true" />
                          {revealed ? "Hide answer" : "Reveal answer"}
                        </Button>
                      </div>
                      {revealed ? (
                        <p className="mt-3 border-t border-hairline pt-3 text-caption leading-relaxed text-ink-muted">
                          {item.answer}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section className="rounded-sm border border-hairline bg-panel p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                  Field Notes
                </p>
                <h2 className="mt-1 font-display text-title-sm font-semibold text-ink">
                  Personal lesson notes
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={handleSaveNotes}
              >
                Save notes
              </Button>
            </div>
            <Textarea
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Write down pattern cues, invariants, or mistakes to remember..."
              rows={4}
              className="mt-3"
            />
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
            <Link
              href="/dsa/roadmap"
              className={buttonVariants({ variant: "outline", size: "default" })}
            >
              Back to Roadmap
            </Link>
            <Button
              type="button"
              variant={isCompleted ? "outline" : "default"}
              size="default"
              disabled={isBusy}
              onClick={handleToggleComplete}
              className="gap-2"
            >
              <CheckIcon className="size-4" aria-hidden="true" />
              {isCompleted ? "Completed" : "Mark Lesson Complete"}
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function LessonSectionCard({
  id,
  number,
  title,
  checked,
  disabled,
  onToggle,
  children,
}: {
  id: string;
  number: string;
  title: string;
  checked: boolean;
  disabled: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      id={`section-${id}`}
      className="scroll-mt-32 rounded-sm border border-hairline bg-panel p-5 md:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-hairline pb-3">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-micro tracking-[0.1em] text-ink-subtle">
            {number}
          </span>
          <h2 className="font-display text-title-sm font-semibold tracking-[-0.015em] text-ink">
            {title}
          </h2>
        </div>
        <label className="flex cursor-pointer items-center gap-2 font-mono text-micro text-ink-muted uppercase">
          <Checkbox
            checked={checked}
            disabled={disabled}
            onCheckedChange={onToggle}
            aria-label={`Mark ${title} reviewed`}
          />
          <span className="hidden sm:inline">
            {checked ? "Reviewed" : "Mark reviewed"}
          </span>
        </label>
      </div>
      {children}
    </section>
  );
}

function BulletList({
  items,
  emptyText = "None listed.",
}: {
  items: string[];
  emptyText?: string;
}) {
  if (items.length === 0) {
    return <p className="text-caption text-ink-subtle">{emptyText}</p>;
  }
  return (
    <ul className="space-y-2">
      {items.map((item, idx) => (
        <li
          key={idx}
          className="flex items-start gap-2.5 text-body leading-relaxed text-ink-muted"
        >
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-track-accent" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
