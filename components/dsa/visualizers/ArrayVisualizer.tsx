"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  generateArrayHashTrace,
  generateBinarySearchTrace,
  generateKadaneTrace,
  generatePrefixSumTrace,
  generateSlidingWindowTrace,
  generateSortingIntervalsTrace,
  generateTwoPointersTrace,
  type ArrayPointerState,
  type SortingIntervalsState,
} from "@/lib/dsa/visualizers/array-traces";
import { VISUALIZER_METADATA } from "@/lib/dsa/visualizers";
import { cn } from "@/lib/utils";
import { VisualizerShell, useVisualizerPlayback } from "./VisualizerShell";

type ArrayVariant =
  | "array-hash"
  | "two-pointers"
  | "sliding-window"
  | "prefix-sum"
  | "binary-search"
  | "greedy";

function parseNumberList(raw: string, fallback: number[]): number[] {
  const parsed = raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return parsed.length > 0 ? parsed : fallback;
}

const DEFAULTS: Record<ArrayVariant, { nums: string; param: string; paramLabel: string }> = {
  "array-hash": { nums: "2, 7, 11, 15, 3", param: "9", paramLabel: "Target" },
  "two-pointers": { nums: "1, 3, 4, 6, 8, 11", param: "10", paramLabel: "Target" },
  "sliding-window": { nums: "2, 1, 5, 1, 3, 2", param: "3", paramLabel: "Window k" },
  "prefix-sum": { nums: "3, 1, 4, 1, 5, 9", param: "1, 4", paramLabel: "Query L,R" },
  "binary-search": { nums: "2, 5, 8, 12, 16, 23, 38, 56", param: "23", paramLabel: "Target" },
  greedy: { nums: "-2, 1, -3, 4, -1, 2, 1, -5, 4", param: "", paramLabel: "" },
};

export function ArrayAlgorithmVisualizer({ variant }: { variant: ArrayVariant }) {
  const def = DEFAULTS[variant];
  const [numsInput, setNumsInput] = React.useState(def.nums);
  const [paramInput, setParamInput] = React.useState(def.param);
  const [appliedNums, setAppliedNums] = React.useState<number[]>(() => parseNumberList(def.nums, [1, 2, 3]));
  const [appliedParam, setAppliedParam] = React.useState(def.param);

  const trace = React.useMemo(() => {
    if (variant === "array-hash") {
      return generateArrayHashTrace(appliedNums, Number(appliedParam) || 9);
    }
    if (variant === "two-pointers") {
      return generateTwoPointersTrace(appliedNums, Number(appliedParam) || 10);
    }
    if (variant === "sliding-window") {
      return generateSlidingWindowTrace(appliedNums, Number(appliedParam) || 3);
    }
    if (variant === "prefix-sum") {
      const [l = 0, r = 2] = parseNumberList(appliedParam, [0, 2]);
      return generatePrefixSumTrace(appliedNums, l, r);
    }
    if (variant === "binary-search") {
      return generateBinarySearchTrace(appliedNums, Number(appliedParam) || 23);
    }
    return generateKadaneTrace(appliedNums);
  }, [variant, appliedNums, appliedParam]);

  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA[variant];

  const applyInput = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedNums(parseNumberList(numsInput, [1, 2, 3]));
    setAppliedParam(paramInput);
    playback.reset();
  };

  const applyPreset = (numsStr: string, paramStr = "") => {
    setNumsInput(numsStr);
    setParamInput(paramStr);
    setAppliedNums(parseNumberList(numsStr, [1, 2, 3]));
    setAppliedParam(paramStr);
    playback.reset();
  };

  return (
    <VisualizerShell
      title={meta.title}
      subtitle={meta.subtitle}
      trace={trace}
      stepIndex={playback.stepIndex}
      onPrev={playback.prev}
      onNext={playback.next}
      onTogglePlay={playback.togglePlay}
      onReset={playback.reset}
      isPlaying={playback.isPlaying}
      speedMs={playback.speedMs}
      onSpeedChange={playback.setSpeedMs}
      controls={
        <form onSubmit={applyInput} className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-48 flex-1 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">Array (comma-separated)</span>
            <Input
              value={numsInput}
              onChange={(e) => setNumsInput(e.target.value)}
              aria-label="Array values"
            />
          </label>
          {def.paramLabel ? (
            <label className="flex w-32 flex-col gap-1">
              <span className="font-mono text-micro uppercase text-ink-subtle">{def.paramLabel}</span>
              <Input
                value={paramInput}
                onChange={(e) => setParamInput(e.target.value)}
                aria-label={def.paramLabel}
              />
            </label>
          ) : null}
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
          {variant === "greedy" ? (
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => applyPreset("-2, 1, -3, 4, -1, 2, 1, -5, 4")}
              >
                Classic
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => applyPreset("-5, -2, -8, -1, -4")}
              >
                All-Negative
              </Button>
            </div>
          ) : null}
        </form>
      }
    >
      {(step) => <ArrayStage state={step.state} />}
    </VisualizerShell>
  );
}

function ArrayStage({ state }: { state: ArrayPointerState }) {
  const { array, pointers, highlighted, windowRange, bestRange, prefixSums, hashEntries, kadane } = state;

  return (
    <div className="space-y-4">
      {kadane ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-sm border border-hairline bg-panel p-2.5">
            <div className="font-mono text-micro uppercase text-ink-subtle">current_sum</div>
            <div className="font-mono text-title-sm text-ink">{kadane.currentSum}</div>
          </div>
          <div className="rounded-sm border border-phase-1/50 bg-phase-1/10 p-2.5">
            <div className="font-mono text-micro uppercase text-ink-subtle">max_sum</div>
            <div className="font-mono text-title-sm text-ink">{kadane.maxSum}</div>
          </div>
          <div className="rounded-sm border border-hairline bg-panel p-2.5">
            <div className="font-mono text-micro uppercase text-ink-subtle">Decision</div>
            <Badge variant={kadane.decision === "reset" ? "phase-4" : "phase-1"} className="mt-1">
              {kadane.decision.toUpperCase()}
            </Badge>
          </div>
          <div className="rounded-sm border border-hairline bg-panel p-2.5">
            <div className="font-mono text-micro uppercase text-ink-subtle">Best Subarray</div>
            <div className="font-mono text-body text-ink">
              [{kadane.bestStart}..{kadane.bestEnd}]
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {array.map((val, idx) => {
          const isHighlighted = highlighted.includes(idx);
          const inWindow = windowRange ? idx >= windowRange[0] && idx <= windowRange[1] : false;
          const inBest = bestRange ? idx >= bestRange[0] && idx <= bestRange[1] : false;
          const activePointers = Object.entries(pointers)
            .filter(([, pIdx]) => pIdx === idx)
            .map(([name]) => name);

          return (
            <div key={idx} className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "flex min-w-12 flex-col items-center justify-center rounded-sm border px-3 py-2 font-mono transition-colors",
                  isHighlighted
                    ? "border-phase-1 bg-phase-1/20 text-ink"
                    : inBest
                      ? "border-phase-2 bg-phase-2/15 text-ink"
                      : inWindow
                        ? "border-phase-3 bg-phase-3/10 text-ink"
                        : "border-hairline bg-panel text-ink-muted",
                )}
              >
                <span className="text-body font-semibold">{val}</span>
                <span className="text-micro text-ink-subtle">[{idx}]</span>
              </div>
              <div className="flex min-h-5 flex-wrap justify-center gap-1">
                {activePointers.map((pName) => (
                  <Badge key={pName} variant="phase-5">
                    {pName}
                  </Badge>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {prefixSums ? (
        <div className="space-y-1.5 border-t border-hairline pt-3">
          <div className="font-mono text-micro uppercase text-ink-subtle">Prefix Sums</div>
          <div className="flex flex-wrap gap-1.5">
            {prefixSums.map((ps, idx) => (
              <div key={idx} className="rounded-xs border border-hairline bg-panel px-2 py-1 font-mono text-caption text-ink">
                p[{idx}]={ps}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {hashEntries && hashEntries.length > 0 ? (
        <div className="space-y-1.5 border-t border-hairline pt-3">
          <div className="font-mono text-micro uppercase text-ink-subtle">Hash Map (value -&gt; index)</div>
          <div className="flex flex-wrap gap-1.5">
            {hashEntries.map((entry) => (
              <Badge key={entry.key} variant="outline">
                {entry.key} -&gt; {entry.value}
              </Badge>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SortingIntervalsVisualizer() {
  const [raw, setRaw] = React.useState("1-3, 2-6, 8-10, 15-18");
  const [intervals, setIntervals] = React.useState<Array<[number, number]>>([
    [1, 3],
    [2, 6],
    [8, 10],
    [15, 18],
  ]);

  const trace = React.useMemo(() => generateSortingIntervalsTrace(intervals), [intervals]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["sorting-intervals"];

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = raw
      .split(",")
      .map((pair) => pair.trim().split(/[-:]/).map(Number))
      .filter((p): p is [number, number] => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (parsed.length > 0) {
      setIntervals(parsed);
      playback.reset();
    }
  };

  return (
    <VisualizerShell
      title={meta.title}
      subtitle={meta.subtitle}
      trace={trace}
      stepIndex={playback.stepIndex}
      onPrev={playback.prev}
      onNext={playback.next}
      onTogglePlay={playback.togglePlay}
      onReset={playback.reset}
      isPlaying={playback.isPlaying}
      speedMs={playback.speedMs}
      onSpeedChange={playback.setSpeedMs}
      controls={
        <form onSubmit={handleApply} className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-56 flex-1 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">Intervals (a-b, c-d)</span>
            <Input value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Intervals" />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
        </form>
      }
    >
      {(step) => <IntervalsStage state={step.state} />}
    </VisualizerShell>
  );
}

function IntervalsStage({ state }: { state: SortingIntervalsState }) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="font-mono text-micro uppercase text-ink-subtle">Sorted Input Intervals</div>
        <div className="flex flex-wrap gap-2">
          {state.intervals.map(([s, e], idx) => (
            <div
              key={`${s}-${e}-${idx}`}
              className={cn(
                "rounded-sm border px-3 py-1.5 font-mono text-caption",
                state.activeIndex === idx
                  ? "border-phase-1 bg-phase-1/20 text-ink"
                  : "border-hairline bg-panel text-ink-muted",
              )}
            >
              [{s}, {e}]
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-1.5 border-t border-hairline pt-3">
        <div className="font-mono text-micro uppercase text-ink-subtle">Merged Output</div>
        <div className="flex flex-wrap gap-2">
          {state.merged.map(([s, e], idx) => (
            <Badge key={`${s}-${e}-${idx}`} variant="phase-2">
              [{s}, {e}]
            </Badge>
          ))}
        </div>
      </div>
    </div>
  );
}
