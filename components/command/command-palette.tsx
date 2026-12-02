"use client";

import { useCommandState } from "cmdk";
import {
  BarChart3Icon,
  BookOpenIcon,
  CalendarClockIcon,
  CalendarPlusIcon,
  CalendarRangeIcon,
  CheckCircle2Icon,
  CheckIcon,
  CircleIcon,
  Code2Icon,
  CompassIcon,
  ContrastIcon,
  CpuIcon,
  DicesIcon,
  DownloadIcon,
  ExternalLinkIcon,
  HistoryIcon,
  HouseIcon,
  LayoutDashboardIcon,
  LineChartIcon,
  MapIcon,
  PlayIcon,
  PlugIcon,
  RotateCcwIcon,
  RouteIcon,
  RulerIcon,
  SettingsIcon,
  ShuffleIcon,
  TargetIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { isAuthRequiredError, useAuth } from "@/components/auth/auth-provider";
import { ShortcutsDialog } from "@/components/command/shortcuts-dialog";
import { GitHubIcon } from "@/components/icons/github-icon";
import { dsaCurriculum, dsaProblemById } from "@/content/dsa";
import type { DSADifficulty, DSAProblem } from "@/content/dsa/schema";
import {
  readDSACommandRecents,
  recordDSACommandRecent,
  type DSACommandRecent,
  type DSACommandRecentKind,
} from "@/lib/dsa/command-recents";
import { getProblemProgress, isProblemSolved } from "@/lib/dsa/progress";
import { buildRevisionQueue } from "@/lib/dsa/revision";
import { VISUALIZER_METADATA } from "@/lib/dsa/visualizers";
import { resetAllProgress, exportSnapshot } from "@/lib/data-actions";
import { sectionHref, trackSwitchHref } from "@/lib/routes";
import { siteConfig } from "@/lib/site";
import { useTheme } from "@/components/theme/theme-provider";
import { themeOptionLabels, themeSettings } from "@/lib/theme/config";
import { cn } from "@/lib/utils";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useDSAStore } from "@/store/dsa-store";
import { useRoadmapStore } from "@/store/roadmap-store";
import { useUiStore } from "@/store/ui-store";
import type { ProblemStatus } from "@/types/dsa";
import type { TrackSection } from "@/types/roadmap";

const sectionByEventKey: Record<string, TrackSection> = {
  "1": "roadmap",
  "2": "log",
  "3": "timeline",
};

const dsaSectionByEventKey: Record<string, string> = {
  "1": "/dsa/roadmap",
  "2": "/dsa/practice",
  "3": "/dsa/revision",
  "4": "/dsa/dashboard",
  "5": "/dsa/timeline",
  "6": "/dsa/analytics",
  "7": "/dsa/visualizers",
  "8": "/dsa/settings",
};

const navItems: Array<{
  section: TrackSection;
  label: string;
  icon: typeof HouseIcon;
  shortcut: string;
}> = [
  { section: "roadmap", label: "Go to Roadmap", icon: HouseIcon, shortcut: "1" },
  { section: "log", label: "Go to Field log", icon: LineChartIcon, shortcut: "2" },
  { section: "timeline", label: "Go to Timeline", icon: RulerIcon, shortcut: "3" },
];

type DSAPageItem = {
  id: string;
  label: string;
  href: string;
  keywords: string;
  icon: typeof HouseIcon;
};

const dsaPageItems: DSAPageItem[] = [
  {
    id: "roadmap",
    label: "Roadmap",
    href: "/dsa/roadmap",
    keywords: "phases curriculum plan",
    icon: MapIcon,
  },
  {
    id: "practice",
    label: "Practice",
    href: "/dsa/practice",
    keywords: "problems tracker solve",
    icon: Code2Icon,
  },
  {
    id: "revision",
    label: "Revision",
    href: "/dsa/revision",
    keywords: "review spaced repetition due",
    icon: RotateCcwIcon,
  },
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dsa/dashboard",
    keywords: "overview stats home",
    icon: LayoutDashboardIcon,
  },
  {
    id: "timeline",
    label: "Timeline",
    href: "/dsa/timeline",
    keywords: "schedule weeks plan interview",
    icon: CalendarRangeIcon,
  },
  {
    id: "analytics",
    label: "Analytics",
    href: "/dsa/analytics",
    keywords: "charts readiness mock interview",
    icon: BarChart3Icon,
  },
  {
    id: "visualizers",
    label: "Visualizers",
    href: "/dsa/visualizers",
    keywords: "algorithm animations interactive labs",
    icon: CpuIcon,
  },
  {
    id: "settings",
    label: "Settings",
    href: "/dsa/settings",
    keywords: "preferences backup import export reset",
    icon: SettingsIcon,
  },
];

const dsaVisualizerItems = Array.from(
  new Map(
    dsaCurriculum.phases.map((phase) => [
      phase.visualizerId,
      {
        phase,
        meta: VISUALIZER_METADATA[phase.visualizerId],
      },
    ]),
  ).values(),
);

const recentKindLabels: Record<DSACommandRecentKind, string> = {
  problem: "Problem",
  page: "Page",
  phase: "Phase",
  visualizer: "Visualizer",
};

type DSAQuickAction = {
  id: string;
  label: string;
  keywords: string;
  icon: typeof HouseIcon;
  disabled?: boolean;
  shortcut?: string;
  onSelect: () => void;
};

type DSAPaletteMode =
  "all" | "actions" | "patterns" | "difficulty" | "solved" | "unsolved";

type ParsedDSAQuery = {
  mode: DSAPaletteMode;
  text: string;
  tokens: string[];
};

function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT")
  );
}

function tokenize(value: string): string[] {
  return value.toLowerCase().split(/\s+/).filter(Boolean);
}

function parseDSAQuery(raw: string): ParsedDSAQuery {
  const trimmed = raw.trim();
  if (trimmed.startsWith(">")) {
    const text = trimmed.slice(1).trim();
    return { mode: "actions", text, tokens: tokenize(text) };
  }
  if (trimmed.startsWith("#")) {
    const text = trimmed.slice(1).trim();
    return { mode: "patterns", text, tokens: tokenize(text) };
  }
  if (trimmed.startsWith("!")) {
    const text = trimmed.slice(1).trim();
    return { mode: "difficulty", text, tokens: tokenize(text) };
  }

  const words = tokenize(trimmed);
  const unsolvedIndex = words.indexOf("unsolved");
  if (unsolvedIndex >= 0) {
    const text = words.filter((_, index) => index !== unsolvedIndex).join(" ");
    return { mode: "unsolved", text, tokens: tokenize(text) };
  }
  const solvedIndex = words.indexOf("solved");
  if (solvedIndex >= 0) {
    const text = words.filter((_, index) => index !== solvedIndex).join(" ");
    return { mode: "solved", text, tokens: tokenize(text) };
  }

  return { mode: "all", text: trimmed.toLowerCase(), tokens: words };
}

function matchesTokens(haystack: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const hay = haystack.toLowerCase();
  return tokens.every((token) => hay.includes(token));
}

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function matchesPattern(problem: DSAProblem, phaseTitle: string, text: string): boolean {
  const needle = normalizeToken(text);
  if (!needle) return true;

  const haystack = [problem.pattern, problem.subPattern ?? "", phaseTitle]
    .map(normalizeToken)
    .join(" ");

  if (haystack.includes(needle)) return true;
  if (needle === "dp") {
    return haystack.includes("dynamic-programming") || haystack.includes("dp");
  }
  if (needle === "graphs") return haystack.includes("graph");
  if (needle.endsWith("s") && haystack.includes(needle.slice(0, -1))) return true;
  return false;
}

function parseDifficulty(text: string): DSADifficulty | null | undefined {
  const value = text.trim().toLowerCase();
  if (!value) return undefined;
  if ("easy".startsWith(value)) return "Easy";
  if ("medium".startsWith(value)) return "Medium";
  if ("hard".startsWith(value)) return "Hard";
  return null;
}

function problemSearchText(
  problem: DSAProblem,
  phaseTitle: string,
  status: ProblemStatus,
): string {
  return [
    `#${problem.id}`,
    String(problem.id),
    problem.title,
    problem.pattern,
    problem.subPattern ?? "",
    phaseTitle,
    problem.difficulty,
    isProblemSolved(status) ? "solved" : "unsolved",
    status.replace(/_/g, " "),
  ]
    .join(" ")
    .toLowerCase();
}

function problemHref(problemId: number): string {
  return `/dsa/practice?problem=${problemId}`;
}

function problemRecent(problem: DSAProblem): DSACommandRecent {
  return {
    id: `problem-${problem.id}`,
    kind: "problem",
    label: `#${problem.id} ${problem.title}`,
    href: problemHref(problem.id),
    problemId: problem.id,
    visitedAt: 0,
  };
}

function ThemeCommandGroup({
  runCommand,
  tokens,
}: {
  runCommand: (run: () => void) => void;
  tokens?: string[];
}) {
  const { theme, setTheme } = useTheme();
  const visibleSettings = themeSettings.filter((setting) =>
    matchesTokens(`theme ${themeOptionLabels[setting]} ${setting}`, tokens ?? []),
  );
  if (visibleSettings.length === 0) return null;

  return (
    <CommandGroup heading="Theme">
      {visibleSettings.map((setting) => (
        <CommandItem
          key={setting}
          value={`Theme: ${themeOptionLabels[setting]}`}
          onSelect={() => runCommand(() => setTheme(setting))}
        >
          <ContrastIcon aria-hidden="true" />
          Theme: {themeOptionLabels[setting]}
          {theme === setting ? (
            <CheckIcon aria-hidden="true" className="ml-auto text-track-accent" />
          ) : null}
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

function RoadmapCommandGroups({ runCommand }: { runCommand: (run: () => void) => void }) {
  const { requireAuth } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openTopic = useUiStore((state) => state.openTopic);
  const setStartDateOpen = useUiStore((state) => state.setStartDateOpen);
  const snapshot = useRoadmapStore((state) => state.snapshot);
  const phases = snapshot.phases;
  const tracks = snapshot.tracks;
  const slug = snapshot.track.slug;
  const replaceSnapshot = useRoadmapStore((state) => state.replaceSnapshot);

  return (
    <>
      <CommandEmpty>No matching command.</CommandEmpty>

      <CommandGroup heading="Navigate">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <CommandItem
              key={item.section}
              value={`${item.label} ${item.section}`}
              onSelect={() =>
                runCommand(() => router.push(sectionHref(slug, item.section)))
              }
            >
              <Icon aria-hidden="true" />
              {item.label}
              <CommandShortcut>{item.shortcut}</CommandShortcut>
            </CommandItem>
          );
        })}
        <CommandItem
          value="Go to Journey journey"
          onSelect={() => runCommand(() => router.push("/journey"))}
        >
          <CompassIcon aria-hidden="true" />
          Go to Journey
        </CommandItem>
        <CommandItem
          value="Go to Settings settings"
          onSelect={() => runCommand(() => router.push("/settings"))}
        >
          <SettingsIcon aria-hidden="true" />
          Go to Settings
        </CommandItem>
        <CommandItem
          value="Go to MCP & Agents mcp agents tokens settings"
          onSelect={() => runCommand(() => router.push("/settings/mcp"))}
        >
          <PlugIcon aria-hidden="true" />
          Go to MCP &amp; Agents
        </CommandItem>
        <CommandItem
          value="Open GitHub repository github source code repo"
          onSelect={() =>
            runCommand(() => {
              window.open(siteConfig.githubUrl, "_blank", "noopener,noreferrer");
            })
          }
        >
          <GitHubIcon aria-hidden="true" />
          Open GitHub repository
        </CommandItem>
      </CommandGroup>

      <CommandSeparator />

      <CommandGroup heading="Tracks">
        {tracks.map((track, index) => (
          <CommandItem
            key={track.id}
            value={`Switch to ${track.title}`}
            onSelect={() =>
              runCommand(() =>
                router.push(
                  trackSwitchHref(
                    pathname,
                    searchParams.toString(),
                    track.slug,
                    tracks.map((entry) => entry.slug),
                  ),
                ),
              )
            }
          >
            <RouteIcon aria-hidden="true" />
            Switch to {track.title}
            <CommandShortcut>Alt+{index + 1}</CommandShortcut>
          </CommandItem>
        ))}
      </CommandGroup>

      <CommandSeparator />

      {phases.map((phase) => (
        <CommandGroup
          key={phase.id}
          heading={`Phase ${String(phase.order).padStart(2, "0")} · ${phase.title}`}
        >
          {phase.topics.map((topic) => (
            <CommandItem
              key={topic.id}
              value={`${String(phase.order).padStart(2, "0")}_${String(topic.order).padStart(2, "0")} ${topic.title}`}
              onSelect={() =>
                runCommand(() => {
                  if (pathname !== `/${slug}`) router.push(`/${slug}`);
                  openTopic(topic.id);
                })
              }
            >
              <span className="font-mono text-micro tracking-[0.08em] text-ink-subtle tabular-nums">
                {String(phase.order).padStart(2, "0")}.
                {String(topic.order).padStart(2, "0")}
              </span>
              <span className="min-w-0 truncate">{topic.title}</span>
              <CommandShortcut>{topic.durationWeeks}w</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      ))}

      <CommandSeparator />

      <ThemeCommandGroup runCommand={runCommand} />

      <CommandSeparator />

      <CommandGroup heading="Data & system">
        <CommandItem
          value="Export progress JSON"
          onSelect={() => runCommand(() => exportSnapshot(snapshot.track.slug))}
        >
          <DownloadIcon aria-hidden="true" />
          Export progress JSON
        </CommandItem>
        <CommandItem
          value="Set start date"
          onSelect={() => runCommand(() => setStartDateOpen(true))}
        >
          <CalendarPlusIcon aria-hidden="true" />
          Set start date
        </CommandItem>
        <CommandItem
          value="Reset progress"
          onSelect={() =>
            runCommand(() => {
              if (!requireAuth()) return;
              void resetAllProgress(snapshot, replaceSnapshot);
            })
          }
        >
          <TriangleAlertIcon aria-hidden="true" />
          <span className="text-phase-4">Reset progress</span>
          <CommandShortcut>undo toast</CommandShortcut>
        </CommandItem>
      </CommandGroup>
    </>
  );
}

function DSACommandInput({
  query,
  onQueryChange,
  onExternalOpen,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onExternalOpen: (problemId: number) => void;
}) {
  const selectedValue = useCommandState((state) => state.value);

  return (
    <CommandInput
      value={query}
      onValueChange={onQueryChange}
      placeholder="Search DSA…  > actions · # pattern · ! difficulty"
      onKeyDown={(event) => {
        if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
        const match = /^problem-(\d+)$/.exec(selectedValue ?? "");
        if (!match) return;
        event.preventDefault();
        event.stopPropagation();
        onExternalOpen(Number(match[1]));
      }}
    />
  );
}

function DSACommandGroups({
  open,
  query,
  runCommand,
}: {
  open: boolean;
  query: string;
  runCommand: (run: () => void) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const snapshot = useDSAStore((state) => state.snapshot);
  const pending = useDSAStore((state) => state.pending);
  const updateProblemMeta = useDSAStore((state) => state.updateProblemMeta);
  const tracks = useRoadmapStore((state) => state.snapshot.tracks);
  const selectedProblemId = useUiStore((state) => state.dsaProblemId);
  const setDsaProblemId = useUiStore((state) => state.setDsaProblemId);

  const recents = useMemo(() => (open ? readDSACommandRecents() : []), [open]);

  const parsed = useMemo(() => parseDSAQuery(query), [query]);
  const phaseTitleByOrder = useMemo(
    () => new Map(dsaCurriculum.phases.map((phase) => [phase.order, phase.title])),
    [],
  );

  const revisionQueue = useMemo(
    () => buildRevisionQueue(dsaCurriculum.problems, snapshot),
    [snapshot],
  );

  const selectedProblem = selectedProblemId
    ? (dsaProblemById.get(selectedProblemId) ?? null)
    : null;
  const selectedProgress = selectedProblem
    ? getProblemProgress(snapshot, selectedProblem.id)
    : null;
  const selectedSolved = selectedProgress
    ? isProblemSolved(selectedProgress.status)
    : false;

  const unsolvedProblems = useMemo(
    () =>
      dsaCurriculum.problems.filter(
        (problem) => !isProblemSolved(getProblemProgress(snapshot, problem.id).status),
      ),
    [snapshot],
  );
  const continueProblem = unsolvedProblems[0] ?? null;

  const unsolvedByDifficulty = useMemo(() => {
    const groups: Record<DSADifficulty, DSAProblem[]> = {
      Easy: [],
      Medium: [],
      Hard: [],
    };
    for (const problem of unsolvedProblems) {
      groups[problem.difficulty].push(problem);
    }
    return groups;
  }, [unsolvedProblems]);

  const visibleProblems = useMemo(() => {
    if (parsed.mode === "actions") return [];
    const difficultyFilter =
      parsed.mode === "difficulty" ? parseDifficulty(parsed.text) : undefined;

    return dsaCurriculum.problems.filter((problem) => {
      const progress = getProblemProgress(snapshot, problem.id);

      if (parsed.mode === "solved" && !isProblemSolved(progress.status)) {
        return false;
      }
      if (parsed.mode === "unsolved" && isProblemSolved(progress.status)) {
        return false;
      }
      if (parsed.mode === "patterns") {
        return matchesPattern(
          problem,
          phaseTitleByOrder.get(problem.phaseOrder) ?? "",
          parsed.text,
        );
      }
      if (parsed.mode === "difficulty") {
        if (difficultyFilter === null) return false;
        if (difficultyFilter !== undefined && problem.difficulty !== difficultyFilter) {
          return false;
        }
        return true;
      }
      if (parsed.mode === "all" && parsed.tokens.length === 0) return false;
      if (parsed.tokens.length === 0) return true;

      const phaseTitle = phaseTitleByOrder.get(problem.phaseOrder) ?? "";
      return matchesTokens(
        problemSearchText(problem, phaseTitle, progress.status),
        parsed.tokens,
      );
    });
  }, [parsed, phaseTitleByOrder, snapshot]);

  const visiblePages = useMemo(() => {
    if (parsed.mode !== "all") return [];
    return dsaPageItems.filter((page) =>
      matchesTokens(`${page.label} ${page.keywords}`, parsed.tokens),
    );
  }, [parsed]);

  const visiblePhases = useMemo(() => {
    if (parsed.mode !== "all") return [];
    return dsaCurriculum.phases.filter((phase) =>
      matchesTokens(
        `${phase.order} p${String(phase.order).padStart(2, "0")} ${phase.title} ${phase.subtitle}`,
        parsed.tokens,
      ),
    );
  }, [parsed]);

  const visibleVisualizers = useMemo(() => {
    if (parsed.mode !== "all") return [];
    return dsaVisualizerItems.filter(({ phase, meta }) =>
      matchesTokens(
        `${meta.title} ${meta.subtitle} ${meta.id} ${phase.title}`,
        parsed.tokens,
      ),
    );
  }, [parsed]);

  const visibleTracks = useMemo(() => {
    if (parsed.mode !== "all") return [];
    return tracks.filter((track) =>
      matchesTokens(`${track.title} ${track.slug} track switch`, parsed.tokens),
    );
  }, [parsed, tracks]);

  const handleOpenProblem = useCallback(
    (problem: DSAProblem) => {
      setDsaProblemId(problem.id);
      recordDSACommandRecent(problemRecent(problem));
      router.push(problemHref(problem.id));
    },
    [router, setDsaProblemId],
  );

  const handleToggleSolved = useCallback(
    async (problem: DSAProblem, solved: boolean) => {
      try {
        await updateProblemMeta(problem.id, {
          status: solved ? "unseen" : "solved_clean",
        });
        toast.success(
          solved ? `#${problem.id} marked unsolved.` : `#${problem.id} marked solved.`,
        );
      } catch (err) {
        if (isAuthRequiredError(err)) return;
        toast.error(err instanceof Error ? err.message : "Failed to update problem.");
      }
    },
    [updateProblemMeta],
  );

  const handleAddToRevision = useCallback(
    async (problem: DSAProblem) => {
      try {
        await updateProblemMeta(problem.id, {
          nextReviewAt: new Date().toISOString(),
        });
        toast.success(`#${problem.id} added to revision due today.`);
      } catch (err) {
        if (isAuthRequiredError(err)) return;
        toast.error(err instanceof Error ? err.message : "Failed to add to revision.");
      }
    },
    [updateProblemMeta],
  );

  const actions: DSAQuickAction[] = [
    {
      id: "continue",
      label: "Continue next unsolved problem",
      keywords: "continue where i left off next resume unsolved problem",
      icon: PlayIcon,
      disabled: !continueProblem,
      shortcut: continueProblem ? `#${continueProblem.id}` : undefined,
      onSelect: () => {
        if (continueProblem) handleOpenProblem(continueProblem);
      },
    },
    {
      id: "random-unsolved",
      label: "Random unsolved problem",
      keywords: "shuffle surprise random unsolved",
      icon: DicesIcon,
      disabled: unsolvedProblems.length === 0,
      onSelect: () => {
        const problem =
          unsolvedProblems[Math.floor(Math.random() * unsolvedProblems.length)];
        if (problem) handleOpenProblem(problem);
      },
    },
    ...(["Easy", "Medium", "Hard"] as const).map((difficulty): DSAQuickAction => ({
      id: `random-${difficulty.toLowerCase()}`,
      label: `Random unsolved ${difficulty} problem`,
      keywords: `shuffle surprise random unsolved ${difficulty.toLowerCase()}`,
      icon: ShuffleIcon,
      disabled: unsolvedByDifficulty[difficulty].length === 0,
      onSelect: () => {
        const pool = unsolvedByDifficulty[difficulty];
        const problem = pool[Math.floor(Math.random() * pool.length)];
        if (problem) handleOpenProblem(problem);
      },
    })),
    {
      id: "revision-due",
      label:
        revisionQueue.totalPending > 0
          ? `Revision due today (${revisionQueue.totalPending})`
          : "Revision due today",
      keywords: "review spaced repetition overdue due revision",
      icon: RotateCcwIcon,
      onSelect: () => router.push("/dsa/revision"),
    },
    {
      id: "mark-solved",
      label: selectedSolved
        ? "Mark the selected problem as unsolved"
        : "Mark the selected problem as solved",
      keywords: "status solved unsolved toggle problem",
      icon: selectedSolved ? CircleIcon : CheckCircle2Icon,
      disabled: !selectedProblem || pending !== null,
      shortcut: selectedProblem ? `#${selectedProblem.id}` : undefined,
      onSelect: () => {
        if (selectedProblem) void handleToggleSolved(selectedProblem, selectedSolved);
      },
    },
    {
      id: "add-revision",
      label: "Add the selected problem to revision",
      keywords: "schedule review spaced repetition problem",
      icon: CalendarClockIcon,
      disabled: !selectedProblem || pending !== null,
      shortcut: selectedProblem ? `#${selectedProblem.id}` : undefined,
      onSelect: () => {
        if (selectedProblem) void handleAddToRevision(selectedProblem);
      },
    },
    {
      id: "open-external",
      label: "Open the selected problem on its external site",
      keywords: "leetcode open external browser problem",
      icon: ExternalLinkIcon,
      disabled: !selectedProblem,
      shortcut: selectedProblem ? "⌘↵" : undefined,
      onSelect: () => {
        if (selectedProblem) {
          window.open(selectedProblem.url, "_blank", "noopener,noreferrer");
        }
      },
    },
    {
      id: "open-selected",
      label: "Open the selected problem in Practice",
      keywords: "open practice problem drawer selected",
      icon: BookOpenIcon,
      disabled: !selectedProblem,
      onSelect: () => {
        if (selectedProblem) handleOpenProblem(selectedProblem);
      },
    },
    {
      id: "current-week",
      label: "Go to the current week on the timeline",
      keywords: "timeline week schedule current",
      icon: CalendarRangeIcon,
      onSelect: () => router.push("/dsa/timeline#dsa-current-week"),
    },
    {
      id: "start-date",
      label: "Set start date",
      keywords: "schedule calendar timeline start date",
      icon: CalendarPlusIcon,
      onSelect: () => router.push("/dsa/timeline#dsa-start-date"),
    },
    {
      id: "interview-date",
      label: "Set interview date",
      keywords: "schedule calendar timeline target interview date",
      icon: TargetIcon,
      onSelect: () => router.push("/dsa/timeline#dsa-target-date"),
    },
  ];

  const visibleActions = actions.filter((action) =>
    parsed.mode === "all" || parsed.mode === "actions"
      ? matchesTokens(`${action.label} ${action.keywords}`, parsed.tokens)
      : false,
  );

  const showRecents = parsed.mode === "all" && parsed.tokens.length === 0;
  const showTheme = parsed.mode === "all";
  const selectedHeading = selectedProblem
    ? `Quick actions · #${selectedProblem.id}`
    : "Quick actions";

  const openRecent = (entry: DSACommandRecent) => {
    if (entry.problemId) setDsaProblemId(entry.problemId);
    router.push(entry.href);
  };

  return (
    <>
      <CommandEmpty>
        No matches. Try &gt; for actions, #pattern, !hard, solved, or unsolved.
      </CommandEmpty>

      {showRecents && recents.length > 0 ? (
        <CommandGroup heading="Recent">
          {recents.map((entry) => (
            <CommandItem
              key={`${entry.kind}-${entry.id}`}
              value={`recent-${entry.kind}-${entry.id}`}
              onSelect={() => runCommand(() => openRecent(entry))}
            >
              <HistoryIcon aria-hidden="true" />
              <span className="min-w-0 truncate">{entry.label}</span>
              <CommandShortcut>{recentKindLabels[entry.kind]}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}

      {visiblePages.length > 0 ? (
        <CommandGroup heading="Pages">
          {visiblePages.map((page) => {
            const Icon = page.icon;
            return (
              <CommandItem
                key={page.id}
                value={`page-${page.id}`}
                onSelect={() =>
                  runCommand(() => {
                    recordDSACommandRecent({
                      id: `page-${page.id}`,
                      kind: "page",
                      label: page.label,
                      href: page.href,
                    });
                    router.push(page.href);
                  })
                }
              >
                <Icon aria-hidden="true" />
                {page.label}
              </CommandItem>
            );
          })}
        </CommandGroup>
      ) : null}

      {visibleActions.length > 0 ? (
        <CommandGroup heading={selectedHeading}>
          {!selectedProblem ? (
            <CommandItem value="selected-problem-hint" disabled>
              <CircleIcon aria-hidden="true" />
              Select a problem in Practice first
            </CommandItem>
          ) : null}
          {visibleActions.map((action) => {
            const Icon = action.icon;
            return (
              <CommandItem
                key={action.id}
                value={`action-${action.id}`}
                disabled={action.disabled}
                onSelect={() => runCommand(action.onSelect)}
              >
                <Icon aria-hidden="true" />
                <span className="min-w-0 truncate">{action.label}</span>
                {action.shortcut ? (
                  <CommandShortcut>{action.shortcut}</CommandShortcut>
                ) : null}
              </CommandItem>
            );
          })}
        </CommandGroup>
      ) : null}

      {visiblePhases.length > 0 ? (
        <CommandGroup heading="Phases">
          {visiblePhases.map((phase) => (
            <CommandItem
              key={phase.id}
              value={`phase-${phase.order}`}
              onSelect={() =>
                runCommand(() => {
                  recordDSACommandRecent({
                    id: `phase-${phase.order}`,
                    kind: "phase",
                    label: `Phase ${String(phase.order).padStart(2, "0")} · ${phase.title}`,
                    href: `/dsa/roadmap#dsa-phase-${phase.order}`,
                  });
                  router.push(`/dsa/roadmap#dsa-phase-${phase.order}`);
                })
              }
            >
              <span className="font-mono text-micro tracking-[0.08em] text-ink-subtle tabular-nums">
                P{String(phase.order).padStart(2, "0")}
              </span>
              <span className="min-w-0 truncate">{phase.title}</span>
              <CommandShortcut>
                {phase.problemIds.length > 0
                  ? `${phase.problemIds.length} problems`
                  : `${phase.estimatedWeeks}w`}
              </CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}

      {visibleProblems.length > 0 ? (
        <CommandGroup heading="Problems">
          {visibleProblems.map((problem) => {
            const progress = getProblemProgress(snapshot, problem.id);
            const solved = isProblemSolved(progress.status);
            return (
              <CommandItem
                key={problem.id}
                value={`problem-${problem.id}`}
                onSelect={() => runCommand(() => handleOpenProblem(problem))}
              >
                {solved ? (
                  <CheckCircle2Icon aria-hidden="true" className="text-success" />
                ) : (
                  <CircleIcon aria-hidden="true" className="text-ink-subtle/50" />
                )}
                <span className="min-w-0 truncate">
                  <span className="font-mono text-micro text-ink-subtle tabular-nums">
                    #{problem.id}
                  </span>{" "}
                  {problem.title}
                </span>
                <CommandShortcut>
                  P{String(problem.phaseOrder).padStart(2, "0")} · {problem.difficulty}
                </CommandShortcut>
                <span
                  className={cn(
                    "font-mono text-micro tracking-[0.06em] uppercase",
                    solved ? "text-success" : "text-ink-subtle",
                  )}
                >
                  {solved ? "Solved" : "Unsolved"}
                </span>
              </CommandItem>
            );
          })}
        </CommandGroup>
      ) : null}

      {visibleVisualizers.length > 0 ? (
        <CommandGroup heading="Visualizers">
          {visibleVisualizers.map(({ phase, meta }) => (
            <CommandItem
              key={meta.id}
              value={`visualizer-${meta.id}`}
              onSelect={() =>
                runCommand(() => {
                  recordDSACommandRecent({
                    id: `visualizer-${meta.id}`,
                    kind: "visualizer",
                    label: meta.title,
                    href: `/dsa/visualizers?v=${meta.id}`,
                  });
                  router.push(`/dsa/visualizers?v=${meta.id}`);
                })
              }
            >
              <CpuIcon aria-hidden="true" />
              <span className="min-w-0 truncate">{meta.title}</span>
              <CommandShortcut>P{String(phase.order).padStart(2, "0")}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}

      {visibleTracks.length > 0 ? (
        <CommandGroup heading="Tracks">
          {visibleTracks.map((track, index) => (
            <CommandItem
              key={track.id}
              value={`track-${track.slug}`}
              onSelect={() =>
                runCommand(() =>
                  router.push(
                    trackSwitchHref(
                      pathname,
                      searchParams.toString(),
                      track.slug,
                      tracks.map((entry) => entry.slug),
                    ),
                  ),
                )
              }
            >
              <RouteIcon aria-hidden="true" />
              Switch to {track.title}
              <CommandShortcut>Alt+{index + 1}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      ) : null}

      {showTheme ? (
        <ThemeCommandGroup
          runCommand={runCommand}
          tokens={parsed.mode === "all" ? parsed.tokens : []}
        />
      ) : null}
    </>
  );
}

export function CommandPalette() {
  const open = useUiStore((state) => state.commandOpen);
  const setOpen = useUiStore((state) => state.setCommandOpen);
  const [helpOpen, setHelpOpen] = useState(false);
  const [query, setQuery] = useState("");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const snapshot = useRoadmapStore((state) => state.snapshot);
  const tracks = snapshot.tracks;
  const slug = snapshot.track.slug;
  const isDsa = slug === "dsa";

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, [setOpen]);

  useEffect(() => {
    if (!isDsa) return;
    const page = dsaPageItems.find((entry) => {
      if (entry.id === "roadmap") {
        return (
          pathname === "/dsa" ||
          pathname === "/dsa/roadmap" ||
          pathname.startsWith("/dsa/topics/")
        );
      }
      return pathname === entry.href;
    });
    if (!page) return;
    recordDSACommandRecent({
      id: `page-${page.id}`,
      kind: "page",
      label: page.label,
      href: page.href,
    });
  }, [isDsa, pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(!open);
        return;
      }
      if (open || helpOpen || isTypingTarget(event.target)) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }

      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        const target = tracks[Number(event.key) - 1];
        if (target) {
          event.preventDefault();
          router.push(
            trackSwitchHref(
              pathname,
              searchParams.toString(),
              target.slug,
              tracks.map((track) => track.slug),
            ),
          );
          return;
        }
      }

      if (isDsa) {
        const href = dsaSectionByEventKey[event.key];
        if (href) {
          event.preventDefault();
          router.push(href);
        }
        return;
      }

      const section = sectionByEventKey[event.key];
      if (section) {
        event.preventDefault();
        router.push(sectionHref(slug, section));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [helpOpen, isDsa, open, pathname, router, searchParams, setOpen, slug, tracks]);

  const runCommand = useCallback(
    (run: () => void) => {
      close();
      run();
    },
    [close],
  );

  const openProblemExternal = useCallback((problemId: number) => {
    const problem = dsaProblemById.get(problemId);
    if (!problem) return;
    recordDSACommandRecent(problemRecent(problem));
    window.open(problem.url, "_blank", "noopener,noreferrer");
  }, []);

  return (
    <>
      <CommandDialog
        title="Command palette"
        description={
          isDsa
            ? "Search DSA pages, phases, problems, visualizers, and actions."
            : "Jump to a track, view, or topic, or run a data command."
        }
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
        commandProps={{ shouldFilter: !isDsa }}
      >
        {isDsa ? (
          <>
            <DSACommandInput
              query={query}
              onQueryChange={setQuery}
              onExternalOpen={(problemId) =>
                runCommand(() => openProblemExternal(problemId))
              }
            />
            <CommandList>
              <DSACommandGroups open={open} query={query} runCommand={runCommand} />
            </CommandList>
          </>
        ) : (
          <>
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Type a command or search topics…"
            />
            <CommandList>
              <RoadmapCommandGroups runCommand={runCommand} />
            </CommandList>
          </>
        )}
      </CommandDialog>

      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} dsa={isDsa} />
    </>
  );
}
