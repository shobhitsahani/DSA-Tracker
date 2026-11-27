"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  generateBacktrackingTrace,
  generateComplexityCurvesTrace,
  generateDp1dTrace,
  generateDp2dTrace,
  type BacktrackingState,
  type ComplexityCurvesState,
  type Dp1dState,
  type Dp2dState,
} from "@/lib/dsa/visualizers/recursion-dp-traces";
import { VISUALIZER_METADATA } from "@/lib/dsa/visualizers";
import { cn } from "@/lib/utils";
import { VisualizerShell, useVisualizerPlayback } from "./VisualizerShell";

function parseNums(raw: string, fallback: number[]): number[] {
  const nums = raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return nums.length > 0 ? nums : fallback;
}

export function BacktrackingVisualizer() {
  const [mode, setMode] = React.useState<"subsets" | "n-queens" | "recursion-tree">("subsets");
  const [raw, setRaw] = React.useState("1, 2, 3");
  const [applied, setApplied] = React.useState<number[]>([1, 2, 3]);

  const trace = React.useMemo(() => {
    if (mode === "subsets") return generateBacktrackingTrace("subsets", applied);
    if (mode === "n-queens") return generateBacktrackingTrace("n-queens", 4);
    return generateBacktrackingTrace("recursion-tree", 4);
  }, [mode, applied]);

  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["backtracking-tree"];

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied(parseNums(raw, [1, 2, 3]));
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["subsets", "n-queens", "recursion-tree"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="xs"
                variant={mode === m ? "default" : "outline"}
                onClick={() => {
                  setMode(m);
                  playback.reset();
                }}
              >
                {m === "subsets" ? "Subsets" : m === "n-queens" ? "N-Queens (4x4)" : "Recursion Tree"}
              </Button>
            ))}
          </div>
          {mode === "subsets" ? (
            <form onSubmit={apply} className="flex items-end gap-2">
              <Input value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Subsets input" />
              <Button type="submit" size="sm" variant="secondary">
                Apply
              </Button>
            </form>
          ) : null}
        </div>
      }
    >
      {(step) => <BacktrackingStage state={step.state} />}
    </VisualizerShell>
  );
}

function BacktrackingStage({ state }: { state: BacktrackingState }) {
  if (state.mode === "n-queens" && state.boardSize) {
    const n = state.boardSize;
    return (
      <div className="space-y-3">
        <div
          className="grid w-fit gap-1"
          style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: n * n }, (_, idx) => {
            const r = Math.floor(idx / n);
            const c = idx % n;
            const hasQueen = state.queens?.[r] === c;
            return (
              <div
                key={idx}
                className={cn(
                  "flex size-10 items-center justify-center rounded-xs border font-mono text-body",
                  hasQueen
                    ? "border-phase-1 bg-phase-1/25 font-bold text-ink"
                    : (r + c) % 2 === 0
                      ? "border-hairline bg-panel text-ink-subtle"
                      : "border-hairline bg-raised text-ink-subtle",
                )}
              >
                {hasQueen ? "Q" : "."}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (state.mode === "recursion-tree" && state.callTree) {
    return (
      <div className="flex flex-wrap gap-2">
        {state.callTree.map((call) => (
          <div
            key={call.id}
            style={{ marginLeft: `${call.depth * 8}px` }}
            className={cn(
              "rounded-sm border px-2.5 py-1 font-mono text-caption",
              state.activeCallId === call.id
                ? "border-phase-1 bg-phase-1/20 text-ink"
                : "border-hairline bg-panel text-ink-muted",
            )}
          >
            {call.label}
            {call.result !== undefined ? ` = ${call.result}` : ""}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="font-mono text-caption text-ink">
        Current Path: [{state.currentPath.join(", ")}]
      </div>
      <div className="flex flex-wrap gap-1.5">
        {state.solutions.map((sol, idx) => (
          <Badge key={idx} variant="phase-2">
            [{sol.join(", ")}]
          </Badge>
        ))}
      </div>
    </div>
  );
}

export function Dp1dVisualizer() {
  const [raw, setRaw] = React.useState("2, 7, 9, 3, 1");
  const [nums, setNums] = React.useState([2, 7, 9, 3, 1]);

  const trace = React.useMemo(() => generateDp1dTrace(nums), [nums]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["dp-1d"];

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setNums(parseNums(raw, [2, 7, 9, 3, 1]));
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
        <form onSubmit={apply} className="flex flex-wrap items-end gap-2">
          <label className="flex min-w-48 flex-1 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">House Values</span>
            <Input value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="1D DP values" />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
        </form>
      }
    >
      {(step) => <Dp1dStage state={step.state} />}
    </VisualizerShell>
  );
}

function Dp1dStage({ state }: { state: Dp1dState }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {state.dp.map((val, idx) => {
          const isActive = state.activeIdx === idx;
          const isDep = state.deps.includes(idx);
          return (
            <div
              key={idx}
              className={cn(
                "flex min-w-14 flex-col items-center rounded-sm border px-3 py-2 font-mono",
                isActive
                  ? "border-phase-1 bg-phase-1/20 text-ink"
                  : isDep
                    ? "border-phase-3 bg-phase-3/15 text-ink"
                    : "border-hairline bg-panel text-ink-muted",
              )}
            >
              <span className="text-micro text-ink-subtle">dp[{idx}]</span>
              <span className="text-body font-semibold">{val}</span>
              <span className="text-micro text-ink-subtle">in:{state.nums[idx]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Dp2dVisualizer() {
  const [t1, setT1] = React.useState("abcde");
  const [t2, setT2] = React.useState("ace");
  const [applied1, setApplied1] = React.useState("abcde");
  const [applied2, setApplied2] = React.useState("ace");

  const trace = React.useMemo(() => generateDp2dTrace(applied1, applied2), [applied1, applied2]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["dp-2d"];

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied1(t1 || "abc");
    setApplied2(t2 || "ac");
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
        <form onSubmit={apply} className="flex flex-wrap items-end gap-2">
          <label className="flex w-36 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">Text 1</span>
            <Input value={t1} onChange={(e) => setT1(e.target.value)} aria-label="Text 1" />
          </label>
          <label className="flex w-36 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">Text 2</span>
            <Input value={t2} onChange={(e) => setT2(e.target.value)} aria-label="Text 2" />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
        </form>
      }
    >
      {(step) => <Dp2dStage state={step.state} />}
    </VisualizerShell>
  );
}

function Dp2dStage({ state }: { state: Dp2dState }) {
  return (
    <div className="overflow-x-auto">
      <table className="border-collapse font-mono text-caption">
        <thead>
          <tr>
            <th className="border border-hairline bg-panel px-2.5 py-1.5 text-ink-subtle"></th>
            <th className="border border-hairline bg-panel px-2.5 py-1.5 text-ink-subtle">-</th>
            {state.text2.split("").map((ch, j) => (
              <th key={j} className="border border-hairline bg-panel px-2.5 py-1.5 text-ink">
                {ch}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {state.table.map((row, i) => (
            <tr key={i}>
              <th className="border border-hairline bg-panel px-2.5 py-1.5 text-ink">
                {i === 0 ? "-" : state.text1[i - 1]}
              </th>
              {row.map((cell, j) => {
                const isActive = state.activeCell?.[0] === i && state.activeCell?.[1] === j;
                const isDep = state.deps.some(([dr, dc]) => dr === i && dc === j);
                return (
                  <td
                    key={j}
                    className={cn(
                      "border border-hairline px-3 py-1.5 text-center",
                      isActive
                        ? "bg-phase-1/25 font-bold text-ink"
                        : isDep
                          ? "bg-phase-3/15 text-ink"
                          : "bg-canvas text-ink-muted",
                    )}
                  >
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ComplexityCurvesVisualizer() {
  const [nRaw, setNRaw] = React.useState("16");
  const [n, setN] = React.useState(16);

  const trace = React.useMemo(() => generateComplexityCurvesTrace(n), [n]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["complexity-curves"];

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setN(Math.max(4, Math.min(64, Number(nRaw) || 16)));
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
        <form onSubmit={apply} className="flex items-end gap-2">
          <label className="flex w-32 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">Max N (4..64)</span>
            <Input value={nRaw} onChange={(e) => setNRaw(e.target.value)} aria-label="Max N" />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
        </form>
      }
    >
      {(step) => <ComplexityStage state={step.state} />}
    </VisualizerShell>
  );
}

function ComplexityStage({ state }: { state: ComplexityCurvesState }) {
  const maxOps = Math.max(1, ...state.curves.map((c) => c.ops));
  return (
    <div className="space-y-2.5">
      {state.curves.map((c) => {
        const pct = Math.max(4, Math.round((c.ops / maxOps) * 100));
        return (
          <div key={c.label} className="space-y-1">
            <div className="flex justify-between font-mono text-caption">
              <span className="text-ink">{c.label}</span>
              <span className="text-ink-muted">{c.ops} ops</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-xs bg-raised">
              <div className="h-full bg-phase-1 transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
