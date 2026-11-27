"use client";

import { phaseColorSlot, type PhaseColorSlot } from "@/lib/phase-color";
import { cn } from "@/lib/utils";
import type { PhaseWithTopics } from "@/types/roadmap";

export type PhaseWindow = {
  phase: PhaseWithTopics;
  startWeek: number;
  endWeek: number;
};

type TimelineMeasureProps = {
  windows: PhaseWindow[];
  totalWeeks: number;
  completedWeeks: number;
  expectedWeek: number | null;
  className?: string;
};

const phaseTint = {
  1: "bg-phase-1/10",
  2: "bg-phase-2/10",
  3: "bg-phase-3/10",
  4: "bg-phase-4/10",
  5: "bg-phase-5/10",
} satisfies Record<PhaseColorSlot, string>;

const phaseFill = {
  1: "bg-phase-1",
  2: "bg-phase-2",
  3: "bg-phase-3",
  4: "bg-phase-4",
  5: "bg-phase-5",
} satisfies Record<PhaseColorSlot, string>;

const phaseText = {
  1: "text-phase-1",
  2: "text-phase-2",
  3: "text-phase-3",
  4: "text-phase-4",
  5: "text-phase-5",
} satisfies Record<PhaseColorSlot, string>;

const phaseBorder = {
  1: "border-[color-mix(in_oklch,var(--phase-1)_50%,transparent)]",
  2: "border-[color-mix(in_oklch,var(--phase-2)_50%,transparent)]",
  3: "border-[color-mix(in_oklch,var(--phase-3)_50%,transparent)]",
  4: "border-[color-mix(in_oklch,var(--phase-4)_50%,transparent)]",
  5: "border-[color-mix(in_oklch,var(--phase-5)_50%,transparent)]",
} satisfies Record<PhaseColorSlot, string>;

/**
 * The signature week measure: a per-week cell block with a "water level"
 * progress fill, a phase index strip, week ticks, and an expected-week crosshair.
 */
export function TimelineMeasure({
  windows,
  totalWeeks,
  completedWeeks,
  expectedWeek,
  className,
}: TimelineMeasureProps) {
  const phaseAt = (week: number) =>
    windows.find((entry) => week >= entry.startWeek && week <= entry.endWeek);

  const expectedPercent =
    expectedWeek === null
      ? 0
      : Math.max(0, Math.min(100, (expectedWeek / totalWeeks) * 100));
  const expectedLabel =
    expectedWeek === null
      ? "unset"
      : `W${String(Math.max(1, Math.ceil(expectedWeek))).padStart(2, "0")}`;

  const cellCount = windows.reduce(
    (total, entry) => total + (entry.endWeek - entry.startWeek + 1),
    0,
  );

  return (
    <div
      className={cn("relative font-mono select-none", className)}
      role="img"
      aria-label={`${totalWeeks}-week measure, ${completedWeeks.toFixed(1)} of ${totalWeeks} weeks complete${
        expectedWeek !== null
          ? `, expected position week ${Math.ceil(expectedWeek)}`
          : ", no start date set"
      }`}
    >
      {/* Phase index strip */}
      <div
        className="grid gap-[2px]"
        style={{ gridTemplateColumns: `repeat(${cellCount}, minmax(0, 1fr))` }}
      >
        {windows.map((entry) => {
          const slot = phaseColorSlot(entry.phase.order);
          return (
            <span
              key={entry.phase.id}
              title={`Phase ${entry.phase.order} · ${entry.phase.title} · W${String(entry.startWeek).padStart(2, "0")}–W${String(entry.endWeek).padStart(2, "0")}`}
              className={cn(
                "flex h-6 min-w-0 items-center overflow-hidden border-b px-1 whitespace-nowrap",
                phaseBorder[slot],
                phaseText[slot],
              )}
              style={{
                gridColumn: `${entry.startWeek} / span ${entry.endWeek - entry.startWeek + 1}`,
              }}
            >
              <span className="truncate text-micro tracking-[0.14em] uppercase">
                {String(entry.phase.order).padStart(2, "0")}
                <span className="hidden text-micro tracking-[-0.02em] xl:inline">
                  {" "}
                  {entry.phase.title}
                </span>
              </span>
            </span>
          );
        })}
      </div>

      {/* Weekly cells with water-level fill */}
      <div className="relative mt-[2px] flex h-20 gap-[2px] md:h-24" aria-hidden="true">
        {Array.from({ length: cellCount }, (_, index) => {
          const week = index + 1;
          const window = phaseAt(week);
          const slot = phaseColorSlot(window?.phase.order ?? 1);
          const fillRatio = Math.max(0, Math.min(1, completedWeeks - index));
          return (
            <span
              key={week}
              className={cn("relative min-w-0 flex-1 overflow-hidden", phaseTint[slot])}
            >
              <span
                className={cn(
                  "absolute inset-x-0 bottom-0 transition-[height] duration-500 ease-out",
                  phaseFill[slot],
                )}
                style={{ height: `${fillRatio * 100}%` }}
              />
            </span>
          );
        })}

        {/* Expected-week crosshair */}
        {expectedWeek !== null ? (
          <span
            className="absolute inset-y-0 z-10 -translate-x-1/2"
            style={{ left: `${expectedPercent}%` }}
          >
            <span className="block h-full w-0 border-l border-dashed border-ink" />
            <span className="absolute -top-[7px] left-1/2 -translate-x-1/2">
              <span className="block h-0 w-0 border-x-[4px] border-t-[6px] border-x-transparent border-t-ink" />
            </span>
          </span>
        ) : null}
      </div>

      {/* Week ticks */}
      <div className="relative mt-1 flex gap-[2px]" aria-hidden="true">
        {Array.from({ length: cellCount }, (_, index) => {
          const week = index + 1;
          const nearCrosshair =
            expectedWeek !== null && Math.abs(week - expectedWeek) < 3.2;
          return (
            <span key={index} className="relative min-w-0 flex-1">
              {week % 4 === 0 && !nearCrosshair ? (
                <>
                  <span className="block h-1.5 w-px bg-ink-subtle" />
                  <span className="absolute top-2 left-1/2 -translate-x-1/2 text-micro tracking-[0.1em] text-ink-subtle">
                    W{String(week).padStart(2, "0")}
                  </span>
                </>
              ) : (
                <span className="block h-1 w-px bg-hairline" />
              )}
            </span>
          );
        })}

        {expectedWeek !== null ? (
          <span
            className="pointer-events-none absolute top-2 -translate-x-1/2 text-micro tracking-[0.1em] text-ink uppercase"
            style={{ left: `${expectedPercent}%` }}
          >
            EXP {expectedLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
