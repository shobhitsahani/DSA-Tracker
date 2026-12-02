"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { CalendarIcon, CheckCircle2Icon, FlagIcon } from "lucide-react";
import { toast } from "sonner";

import { isAuthRequiredError } from "@/components/auth/auth-provider";
import { TickingNumber } from "@/components/ticking-number";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dsaCurriculum } from "@/content/dsa";
import { formatDate } from "@/lib/format";
import {
  buildDSATimeline,
  DEFAULT_DSA_TIMELINE_CONFIG,
  type DSATimelineConfig,
  type DSATimelineStatus,
} from "@/lib/dsa/timeline";
import { phaseBadgeVariant } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import { useDSAStore } from "@/store/dsa-store";

type TimelinePrefs = DSATimelineConfig & {
  preferredDays: number[]; // 1=Mon .. 7=Sun
};

const STORAGE_KEY = "dsa-timeline-config-v1";
const DEFAULT_PREFS: TimelinePrefs = {
  ...DEFAULT_DSA_TIMELINE_CONFIG,
  preferredDays: [1, 2, 3, 4, 5, 6],
};

const DAY_LABELS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 7, label: "Sun" },
] as const;

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedPrefs: TimelinePrefs = DEFAULT_PREFS;

function readPrefs(): TimelinePrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedPrefs;
    cachedRaw = raw;
    if (!raw) {
      cachedPrefs = DEFAULT_PREFS;
      return cachedPrefs;
    }
    const parsed = JSON.parse(raw) as Partial<TimelinePrefs>;
    cachedPrefs = {
      totalWeeks:
        typeof parsed.totalWeeks === "number" && parsed.totalWeeks >= 4
          ? parsed.totalWeeks
          : DEFAULT_PREFS.totalWeeks,
      dailyHours:
        typeof parsed.dailyHours === "number" && parsed.dailyHours >= 0.5
          ? parsed.dailyHours
          : DEFAULT_PREFS.dailyHours,
      studyDaysPerWeek:
        typeof parsed.studyDaysPerWeek === "number" && parsed.studyDaysPerWeek >= 1
          ? parsed.studyDaysPerWeek
          : DEFAULT_PREFS.studyDaysPerWeek,
      revisionDaysPerWeek:
        typeof parsed.revisionDaysPerWeek === "number" && parsed.revisionDaysPerWeek >= 0
          ? parsed.revisionDaysPerWeek
          : DEFAULT_PREFS.revisionDaysPerWeek,
      startDate:
        typeof parsed.startDate === "string" || parsed.startDate === null
          ? parsed.startDate
          : null,
      preferredDays: Array.isArray(parsed.preferredDays)
        ? parsed.preferredDays
        : DEFAULT_PREFS.preferredDays,
    };
    return cachedPrefs;
  } catch {
    cachedPrefs = DEFAULT_PREFS;
    return cachedPrefs;
  }
}

function savePrefs(next: TimelinePrefs): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage errors.
  }
  cachedRaw = serialized;
  cachedPrefs = next;
  listeners.forEach((l) => l());
}

function subscribePrefs(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const STATUS_META: Record<
  DSATimelineStatus,
  {
    label: string;
    variant: "default" | "phase-1" | "phase-2" | "phase-5" | "destructive";
  }
> = {
  unset: { label: "Start date unset", variant: "default" },
  not_started: { label: "Scheduled", variant: "phase-2" },
  ahead: { label: "Ahead of pace", variant: "phase-1" },
  on_track: { label: "On track", variant: "phase-1" },
  behind: { label: "Behind pace", variant: "destructive" },
  complete: { label: "Complete", variant: "phase-1" },
};

export function DSATimelineScreen() {
  const snapshot = useDSAStore((state) => state.snapshot);
  const saveStudyGoals = useDSAStore((state) => state.saveStudyGoals);
  const pending = useDSAStore((state) => state.pending);

  const prefs = useSyncExternalStore(subscribePrefs, readPrefs, () => DEFAULT_PREFS);

  const [targetDateDraft, setTargetDateDraft] = useState(
    () => snapshot.settings.targetDate ?? "",
  );
  const [weeklyTargetDraft, setWeeklyTargetDraft] = useState(() =>
    String(snapshot.settings.weeklyProblemTarget),
  );

  const projection = useMemo(
    () => buildDSATimeline(dsaCurriculum, snapshot, prefs),
    [prefs, snapshot],
  );

  const statusMeta = STATUS_META[projection.status];

  const missedWeeksCount = useMemo(() => {
    if (!projection.currentWeek) return 0;
    return projection.weeklyBreakdown.filter(
      (w) =>
        w.weekNumber < (projection.currentWeek ?? 0) &&
        projection.actualProblemsSolved < w.targetCumulativeProblems,
    ).length;
  }, [projection]);

  const phaseTitleByOrder = useMemo(
    () => new Map(dsaCurriculum.phases.map((p) => [p.order, p.title])),
    [],
  );

  function togglePreferredDay(dayId: number) {
    const exists = prefs.preferredDays.includes(dayId);
    const nextDays = exists
      ? prefs.preferredDays.filter((d) => d !== dayId)
      : [...prefs.preferredDays, dayId].sort((a, b) => a - b);
    if (nextDays.length === 0) return;
    const studyDays = Math.min(7, nextDays.length);
    const revDays = Math.min(prefs.revisionDaysPerWeek, 7 - studyDays);
    savePrefs({
      ...prefs,
      preferredDays: nextDays,
      studyDaysPerWeek: studyDays,
      revisionDaysPerWeek: revDays,
    });
  }

  async function handleSaveGoals() {
    const weeklyTarget = Math.max(1, Math.min(100, Number(weeklyTargetDraft) || 10));
    const dailyMinutes = Math.max(15, Math.min(480, Math.round(prefs.dailyHours * 60)));
    try {
      await saveStudyGoals({
        targetDate: targetDateDraft ? targetDateDraft : null,
        weeklyProblemTarget: weeklyTarget,
        dailyMinutesTarget: dailyMinutes,
      });
      toast.success("Timeline & study targets saved.");
    } catch (err) {
      if (isAuthRequiredError(err)) return;
      toast.error(err instanceof Error ? err.message : "Failed to save targets.");
    }
  }

  return (
    <div className="space-y-8 pt-6 md:pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-8">
        <div>
          <p className="font-mono text-micro tracking-[0.16em] text-phase-1 uppercase">
            DSA / Study schedule
          </p>
          <h1 className="mt-3 font-display text-display-sm leading-[0.98] font-semibold tracking-[-0.045em] text-ink md:text-display">
            16-week timeline<span className="text-phase-1">.</span>
          </h1>
          <p className="mt-4 max-w-2xl font-sans text-body-lg leading-relaxed text-ink-muted">
            Dynamic weekly pacing across 19 phases and 180 problems. Default baseline:
            2h/day, 6 study days/week, 16 weeks.
          </p>
        </div>
        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
      </header>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Planned vs solved
          </p>
          <p className="mt-3 flex items-baseline gap-1.5 font-mono text-title font-medium text-ink">
            <TickingNumber value={projection.actualProblemsSolved} />
            <span className="text-label text-ink-subtle">
              / {projection.expectedProblemsByNow} expected
            </span>
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            Delta: {projection.deltaProblems >= 0 ? "+" : ""}
            {projection.deltaProblems} problems
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Current week
          </p>
          <p className="mt-3 font-mono text-title font-medium text-ink">
            {projection.currentWeek
              ? `W${String(projection.currentWeek).padStart(2, "0")} / ${projection.projectedWeeks}`
              : `${projection.projectedWeeks}w plan`}
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            ~{projection.problemsPerWeek} problems / week
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Est. completion
          </p>
          <p className="mt-3 font-mono text-body font-medium text-ink">
            {formatDate(projection.estimatedCompletionDate)}
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            Interview: {formatDate(snapshot.settings.targetDate)}
          </p>
        </div>

        <div className="rounded-sm border border-hairline bg-panel p-4">
          <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
            Missed targets
          </p>
          <p
            className={cn(
              "mt-3 font-mono text-title font-medium",
              missedWeeksCount > 0 ? "text-phase-4" : "text-phase-1",
            )}
          >
            <TickingNumber value={missedWeeksCount} />
          </p>
          <p className="mt-2 font-mono text-micro text-ink-muted">
            {projection.weeklyStudyHours}h study + {projection.weeklyRevisionHours}h
            rev/wk
          </p>
        </div>
      </section>

      <section
        id="dsa-schedule"
        className="scroll-mt-24 rounded-sm border border-hairline bg-panel p-5"
      >
        <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
          Schedule configuration
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="dsa-start-date"
              className="font-mono text-micro text-ink-subtle uppercase"
            >
              Start date
            </label>
            <Input
              id="dsa-start-date"
              type="date"
              value={prefs.startDate ?? ""}
              onChange={(e) =>
                savePrefs({
                  ...prefs,
                  startDate: e.target.value || null,
                })
              }
              className="mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="dsa-target-date"
              className="font-mono text-micro text-ink-subtle uppercase"
            >
              Target interview date
            </label>
            <Input
              id="dsa-target-date"
              type="date"
              value={targetDateDraft}
              onChange={(e) => setTargetDateDraft(e.target.value)}
              className="mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="dsa-daily-hours"
              className="font-mono text-micro text-ink-subtle uppercase"
            >
              Daily study hours
            </label>
            <Input
              id="dsa-daily-hours"
              type="number"
              min={0.5}
              max={8}
              step={0.5}
              value={prefs.dailyHours}
              onChange={(e) =>
                savePrefs({
                  ...prefs,
                  dailyHours: Math.max(0.5, Number(e.target.value) || 2),
                })
              }
              className="mt-1.5 font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="dsa-total-weeks"
              className="font-mono text-micro text-ink-subtle uppercase"
            >
              Plan duration (weeks)
            </label>
            <Input
              id="dsa-total-weeks"
              type="number"
              min={4}
              max={52}
              value={prefs.totalWeeks}
              onChange={(e) =>
                savePrefs({
                  ...prefs,
                  totalWeeks: Math.max(4, Math.min(52, Number(e.target.value) || 16)),
                })
              }
              className="mt-1.5 font-mono"
            />
          </div>

          <div>
            <label
              htmlFor="dsa-weekly-target"
              className="font-mono text-micro text-ink-subtle uppercase"
            >
              Weekly problem target
            </label>
            <Input
              id="dsa-weekly-target"
              type="number"
              min={1}
              max={100}
              value={weeklyTargetDraft}
              onChange={(e) => setWeeklyTargetDraft(e.target.value)}
              className="mt-1.5 font-mono"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-micro text-ink-subtle uppercase">
              Preferred days ({prefs.studyDaysPerWeek}d/w):
            </span>
            {DAY_LABELS.map((day) => {
              const active = prefs.preferredDays.includes(day.id);
              return (
                <Button
                  key={day.id}
                  type="button"
                  size="sm"
                  variant={active ? "default" : "outline"}
                  onClick={() => togglePreferredDay(day.id)}
                >
                  {day.label}
                </Button>
              );
            })}
          </div>

          <Button
            type="button"
            size="sm"
            disabled={pending !== null}
            onClick={() => void handleSaveGoals()}
          >
            <CalendarIcon className="size-3.5" aria-hidden="true" />
            Save targets
          </Button>
        </div>
      </section>

      <section className="rounded-sm border border-hairline bg-panel p-5">
        <div className="flex items-center gap-2 border-b border-hairline pb-3">
          <FlagIcon className="size-4 text-phase-1" aria-hidden="true" />
          <h2 className="font-mono text-caption tracking-[0.14em] text-ink uppercase">
            Weekly breakdown across 19 phases
          </h2>
        </div>

        <div className="mt-4 divide-y divide-hairline">
          {projection.weeklyBreakdown.map((week) => {
            const isCurrent = projection.currentWeek === week.weekNumber;
            const isPast =
              projection.currentWeek !== null && week.weekNumber < projection.currentWeek;
            const isMet =
              projection.actualProblemsSolved >= week.targetCumulativeProblems;
            const isMissed = isPast && !isMet;

            return (
              <div
                key={week.weekNumber}
                id={isCurrent ? "dsa-current-week" : undefined}
                className={cn(
                  "flex scroll-mt-24 flex-wrap items-center justify-between gap-4 py-3.5",
                  isCurrent && "-mx-3 rounded-sm bg-raised px-3",
                )}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-caption font-semibold text-ink">
                      W{String(week.weekNumber).padStart(2, "0")}
                    </span>
                    {week.startDate && week.endDate && (
                      <span className="font-mono text-micro text-ink-subtle">
                        {week.startDate} → {week.endDate}
                      </span>
                    )}
                    {isCurrent && <Badge variant="phase-1">Current</Badge>}
                    {isMet && (
                      <Badge variant="phase-1">
                        <CheckCircle2Icon className="size-3" aria-hidden="true" />
                        Met
                      </Badge>
                    )}
                    {isMissed && <Badge variant="destructive">Missed</Badge>}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {week.phaseOrders.map((order) => (
                      <Badge key={order} variant={phaseBadgeVariant(order)}>
                        P{String(order).padStart(2, "0")} ·{" "}
                        {phaseTitleByOrder.get(order) ?? `Phase ${order}`}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="text-right font-mono text-micro text-ink-muted">
                  <p className="text-ink">
                    +{week.targetProblemsThisWeek} problems (cum.{" "}
                    {week.targetCumulativeProblems})
                  </p>
                  <p>
                    {week.studyHours}h study · {week.revisionHours}h rev
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
