"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRightIcon,
  BookmarkIcon,
  CheckCircle2Icon,
  SearchIcon,
} from "lucide-react";
import { toast } from "sonner";

import { isAuthRequiredError } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dsaCurriculum, dsaProblemById } from "@/content/dsa";
import type { DSADifficulty, DSAProblem } from "@/content/dsa/schema";
import {
  calculateProblemProgress,
  getProblemProgress,
  isProblemSolved,
} from "@/lib/dsa/progress";
import { recordDSACommandRecent } from "@/lib/dsa/command-recents";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";
import { useUiStore } from "@/store/ui-store";
import type { DSASnapshot, ProblemStatus } from "@/types/dsa";
import { PROBLEM_STATUS_LABELS, ProblemDetailDrawer } from "./problem-detail-drawer";

type PracticeView =
  "all" | "unseen" | "attempted" | "solved" | "bookmarked" | "due" | "by-phase";

type SortKey = "id" | "difficulty" | "status" | "attempts";

const PRACTICE_VIEWS: Array<{ id: PracticeView; label: string }> = [
  { id: "all", label: "All (180)" },
  { id: "unseen", label: "Unseen" },
  { id: "attempted", label: "Attempted" },
  { id: "solved", label: "Solved" },
  { id: "bookmarked", label: "Bookmarked" },
  { id: "due", label: "Due Review" },
  { id: "by-phase", label: "By Phase" },
];

const SORT_LABELS: Record<SortKey, string> = {
  id: "Sort: #ID Order",
  difficulty: "Sort: Difficulty",
  status: "Sort: Status",
  attempts: "Sort: Most Attempts",
};

const DIFFICULTY_RANK: Record<DSADifficulty, number> = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
};

const STATUS_RANK: Record<ProblemStatus, number> = {
  unseen: 1,
  attempted: 2,
  solved_with_help: 3,
  solved_clean: 4,
  mastered: 5,
};

export function PracticeScreen() {
  const searchParams = useSearchParams();
  const initialProblemParam = searchParams.get("problem");
  const initialPhaseParam = searchParams.get("phase");

  const snapshot = useDSAStore((state) => state.snapshot);
  const pending = useDSAStore((state) => state.pending);
  const updateProblemMeta = useDSAStore((state) => state.updateProblemMeta);

  const [view, setView] = useState<PracticeView>("all");
  const [search, setSearch] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [phaseFilter, setPhaseFilter] = useState<string>(initialPhaseParam ?? "all");
  const [sortBy, setSortBy] = useState<SortKey>("id");
  const selectedProblemId = useUiStore((state) => state.dsaProblemId);
  const setSelectedProblemId = useUiStore((state) => state.setDsaProblemId);

  useEffect(() => {
    if (!initialProblemParam) {
      setSelectedProblemId(null);
      return;
    }
    const parsed = Number.parseInt(initialProblemParam, 10);
    if (Number.isFinite(parsed)) setSelectedProblemId(parsed);
  }, [initialProblemParam, setSelectedProblemId]);

  const handleOpenProblem = (problemId: number) => {
    setSelectedProblemId(problemId);
    const problem = dsaProblemById.get(problemId);
    if (!problem) return;
    recordDSACommandRecent({
      id: `problem-${problem.id}`,
      kind: "problem",
      label: `#${problem.id} ${problem.title}`,
      href: `/dsa/practice?problem=${problem.id}`,
      problemId: problem.id,
    });
  };

  const summary = useMemo(
    () => calculateProblemProgress(dsaCurriculum.problems, snapshot),
    [snapshot],
  );

  const [nowMs] = useState(() => Date.now());

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = dsaCurriculum.problems.filter((problem) => {
      const prog = getProblemProgress(snapshot, problem.id);

      if (view === "unseen" && prog.status !== "unseen") return false;
      if (view === "attempted" && prog.status !== "attempted") return false;
      if (view === "solved" && !isProblemSolved(prog.status)) return false;
      if (view === "bookmarked" && !prog.bookmarked) return false;
      if (view === "due") {
        if (!prog.nextReviewAt) return false;
        if (Date.parse(prog.nextReviewAt) > nowMs) return false;
      }

      if (difficultyFilter !== "all" && problem.difficulty !== difficultyFilter) {
        return false;
      }

      if (phaseFilter !== "all" && String(problem.phaseOrder) !== phaseFilter) {
        return false;
      }

      if (q) {
        const matchesId = String(problem.id) === q || `#${problem.id}` === q;
        const matchesText =
          problem.title.toLowerCase().includes(q) ||
          problem.pattern.toLowerCase().includes(q) ||
          (problem.subPattern?.toLowerCase().includes(q) ?? false);
        if (!matchesId && !matchesText) return false;
      }

      return true;
    });

    const sorted = [...list].sort((a, b) => {
      const pa = getProblemProgress(snapshot, a.id);
      const pb = getProblemProgress(snapshot, b.id);
      switch (sortBy) {
        case "difficulty":
          return (
            DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty] || a.id - b.id
          );
        case "status":
          return STATUS_RANK[pa.status] - STATUS_RANK[pb.status] || a.id - b.id;
        case "attempts":
          return pb.attemptCount - pa.attemptCount || a.id - b.id;
        case "id":
        default:
          return a.id - b.id;
      }
    });

    return sorted;
  }, [difficultyFilter, nowMs, phaseFilter, search, snapshot, sortBy, view]);

  const groupedByPhase = useMemo(() => {
    const groups = new Map<number, DSAProblem[]>();
    for (const p of filteredProblems) {
      const arr = groups.get(p.phaseOrder) ?? [];
      arr.push(p);
      groups.set(p.phaseOrder, arr);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredProblems]);

  const selectedProblem = selectedProblemId
    ? (dsaProblemById.get(selectedProblemId) ?? null)
    : null;

  const handleToggleBookmark = async (problemId: number, current: boolean) => {
    try {
      await updateProblemMeta(problemId, { bookmarked: !current });
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to update bookmark.");
    }
  };

  return (
    <div className="pt-8 md:pt-12">
      <header className="grid gap-6 border-b border-hairline pb-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
        <div>
          <p className="font-mono text-micro tracking-[0.16em] text-track-accent uppercase">
            Practice Tracker / 180 Curated Problems
          </p>
          <h1 className="mt-3 font-display text-display-sm font-semibold tracking-[-0.035em] text-ink">
            Problem Set<span className="text-track-accent">.</span>
          </h1>
          <p className="mt-3 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
            Track attempts, mastery status, personal notes, and spaced-repetition
            intervals across all 18 problem-bearing phases.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-sm border border-hairline bg-panel p-4 font-mono text-micro uppercase">
          <div>
            <p className="text-ink-subtle">Solved</p>
            <p className="mt-1 text-title-sm text-ink tabular-nums">
              {summary.solved}/{summary.total}
            </p>
          </div>
          <div>
            <p className="text-ink-subtle">Clean</p>
            <p className="mt-1 text-title-sm text-ink tabular-nums">
              {summary.independentSolved}
            </p>
          </div>
          <div className="text-right">
            <p className="text-ink-subtle">Mastered</p>
            <p className="mt-1 text-title-sm text-track-accent tabular-nums">
              {summary.mastered}
            </p>
          </div>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-1.5 border-b border-hairline pb-4">
        {PRACTICE_VIEWS.map((item) => {
          const active = view === item.id;
          return (
            <Button
              key={item.id}
              type="button"
              variant={active ? "default" : "outline"}
              size="sm"
              onClick={() => setView(item.id)}
            >
              {item.label}
            </Button>
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_150px_180px_160px]">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by #id, title, or pattern..."
            className="pl-9"
          />
        </div>

        <Select
          value={difficultyFilter}
          onValueChange={(v) => v && setDifficultyFilter(v)}
        >
          <SelectTrigger aria-label="Filter by difficulty" className="w-full">
            <SelectValue placeholder="Difficulty">
              {(v: string | null) => (!v || v === "all" ? "All difficulties" : v)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            <SelectItem value="all">All difficulties</SelectItem>
            <SelectItem value="Easy">Easy</SelectItem>
            <SelectItem value="Medium">Medium</SelectItem>
            <SelectItem value="Hard">Hard</SelectItem>
          </SelectContent>
        </Select>

        <Select value={phaseFilter} onValueChange={(v) => v && setPhaseFilter(v)}>
          <SelectTrigger aria-label="Filter by phase" className="w-full">
            <SelectValue placeholder="Phase">
              {(v: string | null) => {
                if (!v || v === "all") return "All phases (1–18)";
                const phase = dsaCurriculum.phases.find((p) => String(p.order) === v);
                return phase
                  ? `Phase ${String(phase.order).padStart(2, "0")}: ${phase.title}`
                  : "Phase";
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            collisionPadding={8}
            collisionAvoidance={{ side: "flip", align: "shift" }}
            className="max-h-[min(70vh,480px)] w-max max-w-[calc(100vw-1rem)] min-w-[18rem]"
          >
            <SelectItem value="all">All phases (1–18)</SelectItem>
            {dsaCurriculum.phases
              .filter((p) => p.order >= 1)
              .map((p) => (
                <SelectItem key={p.id} value={String(p.order)}>
                  Phase {String(p.order).padStart(2, "0")}: {p.title}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => v && setSortBy(v as SortKey)}>
          <SelectTrigger aria-label="Sort problems" className="w-full">
            <SelectValue placeholder="Sort by">
              {(v: SortKey | null) => (v ? SORT_LABELS[v] : "Sort by")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent align="start" alignItemWithTrigger={false}>
            <SelectItem value="id">Sort: #ID Order</SelectItem>
            <SelectItem value="difficulty">Sort: Difficulty</SelectItem>
            <SelectItem value="status">Sort: Status</SelectItem>
            <SelectItem value="attempts">Sort: Most Attempts</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <p className="mt-4 font-mono text-micro tracking-[0.08em] text-ink-subtle uppercase">
        Showing {filteredProblems.length} of {dsaCurriculum.problems.length} problems
      </p>

      {filteredProblems.length === 0 ? (
        <div className="mt-6 rounded-sm border border-hairline bg-panel p-8 text-center">
          <p className="font-display text-body-lg font-semibold text-ink">
            No matching problems
          </p>
          <p className="mt-1 text-caption text-ink-muted">
            Adjust your view tab, search query, or filters.
          </p>
        </div>
      ) : view === "by-phase" ? (
        <div className="mt-6 space-y-8">
          {groupedByPhase.map(([phaseOrder, problems]) => {
            const phase = dsaCurriculum.phases.find((p) => p.order === phaseOrder);
            return (
              <section key={phaseOrder}>
                <div className="mb-3 flex items-center gap-2">
                  <Badge variant={phaseBadgeVariant(phaseOrder)}>
                    Phase {String(phaseOrder).padStart(2, "0")}
                  </Badge>
                  <h2 className="font-display text-title-sm font-semibold text-ink">
                    {phase?.title}
                  </h2>
                </div>
                <ProblemTableAndCards
                  problems={problems}
                  snapshot={snapshot}
                  pending={pending !== null}
                  onOpenProblem={handleOpenProblem}
                  onToggleBookmark={handleToggleBookmark}
                />
              </section>
            );
          })}
        </div>
      ) : (
        <div className="mt-4">
          <ProblemTableAndCards
            problems={filteredProblems}
            snapshot={snapshot}
            pending={pending !== null}
            onOpenProblem={handleOpenProblem}
            onToggleBookmark={handleToggleBookmark}
          />
        </div>
      )}

      <ProblemDetailDrawer
        key={selectedProblem?.id ?? "closed"}
        problem={selectedProblem}
        onClose={() => setSelectedProblemId(null)}
        onSelectProblem={handleOpenProblem}
      />
    </div>
  );
}

function ProblemTableAndCards({
  problems,
  snapshot,
  pending,
  onOpenProblem,
  onToggleBookmark,
}: {
  problems: DSAProblem[];
  snapshot: DSASnapshot;
  pending: boolean;
  onOpenProblem: (id: number) => void;
  onToggleBookmark: (id: number, current: boolean) => void;
}) {
  return (
    <>
      {/* High-density desktop table */}
      <div className="hidden overflow-x-auto rounded-sm border border-hairline bg-panel md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-hairline font-mono text-micro tracking-[0.1em] text-ink-subtle uppercase">
              <th className="px-3 py-2.5">#</th>
              <th className="px-3 py-2.5">Problem</th>
              <th className="px-3 py-2.5">Phase</th>
              <th className="px-3 py-2.5">Pattern</th>
              <th className="px-3 py-2.5">Diff</th>
              <th className="px-3 py-2.5">Complexity</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {problems.map((problem) => {
              const prog = getProblemProgress(snapshot, problem.id);
              const solved = isProblemSolved(prog.status);
              return (
                <tr key={problem.id} className="transition-colors hover:bg-raised">
                  <td className="px-3 py-2.5 font-mono text-micro text-ink-subtle tabular-nums">
                    {problem.id}
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenProblem(problem.id)}
                      className="flex items-center gap-2 text-left font-sans text-caption font-medium text-ink hover:underline"
                    >
                      <CheckCircle2Icon
                        className={cn(
                          "size-3.5 shrink-0",
                          solved ? "text-success" : "text-ink-subtle/40",
                        )}
                        aria-hidden="true"
                      />
                      <span>{problem.title}</span>
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={phaseBadgeVariant(problem.phaseOrder)}>
                      P{String(problem.phaseOrder).padStart(2, "0")}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-caption text-ink-muted">
                    {problem.pattern}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant="outline">{problem.difficulty}</Badge>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-micro text-ink-subtle">
                    {problem.optimalTime} / {problem.optimalSpace}
                  </td>
                  <td className="px-3 py-2.5">
                    <Badge variant={solved ? "default" : "outline"}>
                      {PROBLEM_STATUS_LABELS[prog.status]}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={pending}
                        onClick={() => onToggleBookmark(problem.id, prog.bookmarked)}
                        aria-label={prog.bookmarked ? "Remove bookmark" : "Bookmark"}
                      >
                        <BookmarkIcon
                          className={cn(
                            "size-3.5",
                            prog.bookmarked
                              ? "fill-track-accent text-track-accent"
                              : "text-ink-subtle",
                          )}
                          aria-hidden="true"
                        />
                      </Button>
                      <a
                        href={problem.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        aria-label={`Open ${problem.title} on LeetCode`}
                        className="inline-flex size-7 items-center justify-center rounded-xs text-ink-subtle hover:text-ink"
                      >
                        <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
                      </a>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenProblem(problem.id)}
                      >
                        Open
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {problems.map((problem) => {
          const prog = getProblemProgress(snapshot, problem.id);
          const solved = isProblemSolved(prog.status);
          return (
            <div
              key={problem.id}
              className="rounded-sm border border-hairline bg-panel p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onOpenProblem(problem.id)}
                  className="text-left"
                >
                  <p className="font-mono text-micro text-ink-subtle">
                    #{problem.id} · Phase {String(problem.phaseOrder).padStart(2, "0")}
                  </p>
                  <p className="mt-1 font-display text-body font-semibold text-ink">
                    {problem.title}
                  </p>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={pending}
                  onClick={() => onToggleBookmark(problem.id, prog.bookmarked)}
                  aria-label={prog.bookmarked ? "Remove bookmark" : "Bookmark"}
                >
                  <BookmarkIcon
                    className={cn(
                      "size-4",
                      prog.bookmarked
                        ? "fill-track-accent text-track-accent"
                        : "text-ink-subtle",
                    )}
                    aria-hidden="true"
                  />
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{problem.difficulty}</Badge>
                <Badge variant={solved ? "default" : "outline"}>
                  {PROBLEM_STATUS_LABELS[prog.status]}
                </Badge>
                <Badge variant="secondary">{problem.pattern}</Badge>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-hairline pt-3">
                <a
                  href={problem.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 font-mono text-micro text-ink-muted uppercase hover:text-ink"
                >
                  LeetCode <ArrowUpRightIcon className="size-3" aria-hidden="true" />
                </a>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenProblem(problem.id)}
                >
                  Open Details
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
