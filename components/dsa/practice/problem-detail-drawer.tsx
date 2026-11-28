"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  ChevronRightIcon,
  ClockIcon,
  EyeIcon,
  HistoryIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";

import { isAuthRequiredError } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { dsaPhaseById, dsaProblemById } from "@/content/dsa";
import type { DSAProblem } from "@/content/dsa/schema";
import { getProblemProgress } from "@/lib/dsa/progress";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import type { ProblemStatus } from "@/types/dsa";

export const PROBLEM_STATUS_LABELS: Record<ProblemStatus, string> = {
  unseen: "Unseen",
  attempted: "Attempted",
  solved_with_help: "Solved w/ Help",
  solved_clean: "Solved Clean",
  mastered: "Mastered",
};

type ProblemDetailDrawerProps = {
  problem: DSAProblem | null;
  onClose: () => void;
  onSelectProblem: (problemId: number) => void;
};

export function ProblemDetailDrawer({
  problem,
  onClose,
  onSelectProblem,
}: ProblemDetailDrawerProps) {
  const snapshot = useDSAStore((state) => state.snapshot);
  const pending = useDSAStore((state) => state.pending);
  const updateProblemMeta = useDSAStore((state) => state.updateProblemMeta);
  const logProblemAttempt = useDSAStore((state) => state.logProblemAttempt);

  const progress = problem ? getProblemProgress(snapshot, problem.id) : null;

  const [revealedHints, setRevealedHints] = useState(0);
  const [notesDraft, setNotesDraft] = useState(progress?.personalNotes ?? "");
  const [codeDraft, setCodeDraft] = useState(progress?.codeSnippet ?? "");
  const [durationMinutes, setDurationMinutes] = useState("25");
  const [passedAllTests, setPassedAllTests] = useState(true);
  const [usedHint, setUsedHint] = useState(false);
  const [language, setLanguage] = useState<string>(snapshot.settings.preferredLanguage);
  const [complexityNotes, setComplexityNotes] = useState("");
  const [attemptNotes, setAttemptNotes] = useState("");

  const recentAttempts = useMemo(() => {
    if (!problem) return [];
    return snapshot.problemAttempts.filter((a) => a.problemId === problem.id).slice(0, 8);
  }, [problem, snapshot.problemAttempts]);

  if (!problem || !progress) return null;

  const phase = dsaPhaseById.get(`phase-${problem.phaseOrder}`);
  const isBusy = pending !== null;

  const handleStatusChange = async (nextStatus: string | null) => {
    if (!nextStatus) return;
    try {
      await updateProblemMeta(problem.id, { status: nextStatus as ProblemStatus });
      toast.success(
        `Status updated to ${PROBLEM_STATUS_LABELS[nextStatus as ProblemStatus]}.`,
      );
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  const handleToggleBookmark = async () => {
    try {
      await updateProblemMeta(problem.id, { bookmarked: !progress.bookmarked });
      toast.success(!progress.bookmarked ? "Problem bookmarked." : "Bookmark removed.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to update bookmark.");
    }
  };

  const handleSaveNotesAndCode = async () => {
    try {
      await updateProblemMeta(problem.id, {
        personalNotes: notesDraft,
        codeSnippet: codeDraft,
      });
      toast.success("Notes and snippet saved.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to save notes.");
    }
  };

  const handleLogAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Number.parseInt(durationMinutes, 10) || 0);
    try {
      await logProblemAttempt(problem.id, {
        passedAllTests,
        usedHint,
        durationMinutes: mins,
        language,
        complexityNotes: complexityNotes.trim() || undefined,
        notes: attemptNotes.trim() || undefined,
      });
      setComplexityNotes("");
      setAttemptNotes("");
      toast.success("Attempt logged.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to log attempt.");
    }
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="flex flex-col sm:max-w-[620px]">
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-hairline-strong sm:hidden" />

        <header className="shrink-0 border-b border-hairline px-5 pt-5 pb-5 md:px-7 md:pt-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={phaseBadgeVariant(problem.phaseOrder)}>
                Phase {String(problem.phaseOrder).padStart(2, "0")}
              </Badge>
              <Badge variant="outline">{problem.difficulty}</Badge>
              <Badge variant="secondary">{problem.pattern}</Badge>
              {problem.isPremium ? <Badge variant="outline">Premium</Badge> : null}
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={isBusy}
                onClick={handleToggleBookmark}
                aria-label={progress.bookmarked ? "Remove bookmark" : "Bookmark problem"}
              >
                <BookmarkIcon
                  className={cn(
                    "size-4",
                    progress.bookmarked
                      ? "fill-track-accent text-track-accent"
                      : "text-ink-subtle",
                  )}
                  aria-hidden="true"
                />
              </Button>
              <SheetClose
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close problem drawer"
                  />
                }
              >
                <XIcon />
              </SheetClose>
            </div>
          </div>

          <SheetHeader className="mt-4">
            <SheetTitle className="text-balance">
              #{problem.id} {problem.title}
            </SheetTitle>
            <SheetDescription>
              {phase?.title} · Optimal {problem.optimalTime} time · {problem.optimalSpace}{" "}
              space
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="min-w-[170px]">
              <Select
                value={progress.status}
                onValueChange={handleStatusChange}
                disabled={isBusy}
              >
                <SelectTrigger size="sm" aria-label="Problem status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(PROBLEM_STATUS_LABELS) as ProblemStatus[]).map(
                    (status) => (
                      <SelectItem key={status} value={status}>
                        {PROBLEM_STATUS_LABELS[status]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>

            <a
              href={problem.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 rounded-sm border border-hairline bg-canvas px-3 py-1.5 font-mono text-micro tracking-[0.08em] text-ink uppercase hover:border-hairline-strong"
            >
              <span>Open LeetCode</span>
              <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
            </a>

            <span className="ml-auto font-mono text-micro text-ink-subtle tabular-nums">
              {progress.attemptCount} attempts · {progress.revisionCount} reviews
            </span>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 md:px-7">
          <section className="rounded-sm border border-hairline bg-canvas p-4">
            <p className="font-mono text-micro tracking-[0.12em] text-track-accent uppercase">
              Key Insight
            </p>
            <p className="mt-2 text-caption leading-relaxed text-ink">
              {problem.keyInsight}
            </p>
          </section>

          <section>
            <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
              Approach Steps
            </h3>
            <ol className="mt-2 space-y-2">
              {problem.approachSteps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-caption text-ink-muted"
                >
                  <span className="font-mono text-micro text-ink-subtle tabular-nums">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {problem.hints.length > 0 ? (
            <section>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                  Hints ({revealedHints}/{problem.hints.length})
                </h3>
                {revealedHints < problem.hints.length ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRevealedHints((c) => c + 1)}
                    className="gap-1.5"
                  >
                    <EyeIcon className="size-3.5" aria-hidden="true" />
                    Reveal next hint
                  </Button>
                ) : null}
              </div>
              {revealedHints > 0 ? (
                <ul className="mt-2 space-y-2">
                  {problem.hints.slice(0, revealedHints).map((hint, idx) => (
                    <li
                      key={idx}
                      className="rounded-sm border border-hairline bg-canvas p-3 text-caption text-ink-muted"
                    >
                      {hint}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}

          <section className="rounded-sm border border-hairline bg-canvas p-4">
            <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
              Log Practice Attempt
            </h3>
            <form onSubmit={handleLogAttempt} className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-mono text-micro text-ink-muted uppercase">
                    Duration (min)
                  </span>
                  <Input
                    type="number"
                    min={0}
                    max={300}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-mono text-micro text-ink-muted uppercase">
                    Language
                  </span>
                  <Select value={language} onValueChange={(v) => v && setLanguage(v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="python">Python</SelectItem>
                      <SelectItem value="typescript">TypeScript</SelectItem>
                      <SelectItem value="cpp">C++</SelectItem>
                      <SelectItem value="java">Java</SelectItem>
                      <SelectItem value="go">Go</SelectItem>
                    </SelectContent>
                  </Select>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="flex cursor-pointer items-center gap-2 text-caption text-ink">
                  <Checkbox
                    checked={passedAllTests}
                    onCheckedChange={(v) => setPassedAllTests(Boolean(v))}
                  />
                  Passed all tests
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-caption text-ink">
                  <Checkbox
                    checked={usedHint}
                    onCheckedChange={(v) => setUsedHint(Boolean(v))}
                  />
                  Used hint / editorial
                </label>
              </div>

              <Input
                value={complexityNotes}
                onChange={(e) => setComplexityNotes(e.target.value)}
                placeholder="Complexity achieved (e.g. O(n) time, O(1) space)"
              />
              <Textarea
                value={attemptNotes}
                onChange={(e) => setAttemptNotes(e.target.value)}
                placeholder="Attempt takeaways or bugs hit..."
                rows={2}
              />
              <Button type="submit" size="sm" disabled={isBusy}>
                Log Attempt
              </Button>
            </form>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                Personal Notes &amp; Code Snippet
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={handleSaveNotesAndCode}
              >
                Save Notes &amp; Code
              </Button>
            </div>
            <Textarea
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Personal notes, invariants, edge cases..."
              rows={3}
            />
            <Textarea
              value={codeDraft}
              onChange={(e) => setCodeDraft(e.target.value)}
              placeholder="Paste your clean solution snippet..."
              rows={5}
              className="font-mono text-micro"
            />
          </section>

          {recentAttempts.length > 0 ? (
            <section>
              <h3 className="inline-flex items-center gap-1.5 font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                <HistoryIcon className="size-3.5" aria-hidden="true" />
                Recent Attempts ({recentAttempts.length})
              </h3>
              <ul className="mt-2 divide-y divide-hairline rounded-sm border border-hairline bg-canvas">
                {recentAttempts.map((attempt) => (
                  <li key={attempt.id} className="space-y-1 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-micro">
                      <span
                        className={
                          attempt.passedAllTests ? "text-success" : "text-warning"
                        }
                      >
                        {attempt.passedAllTests ? "Passed" : "Failed"} ·{" "}
                        {PROBLEM_STATUS_LABELS[attempt.statusAfter]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink-subtle tabular-nums">
                        <ClockIcon className="size-3" aria-hidden="true" />
                        {attempt.durationMinutes}m · {attempt.language}
                      </span>
                    </div>
                    {attempt.notes ? (
                      <p className="text-caption text-ink-muted">{attempt.notes}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {problem.relatedProblemIds.length > 0 ? (
            <section>
              <h3 className="font-mono text-micro tracking-[0.12em] text-ink-subtle uppercase">
                Related Problems
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {problem.relatedProblemIds.map((relId) => {
                  const rel = dsaProblemById.get(relId);
                  if (!rel) return null;
                  return (
                    <Button
                      key={rel.id}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onSelectProblem(rel.id)}
                      className="gap-1.5"
                    >
                      <span>
                        #{rel.id} {rel.title}
                      </span>
                      <ChevronRightIcon className="size-3.5" aria-hidden="true" />
                    </Button>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
