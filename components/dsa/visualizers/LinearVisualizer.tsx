"use client";

import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  generateLinkedListTrace,
  generateStackQueueTrace,
  type LinkedListState,
  type StackQueueState,
} from "@/lib/dsa/visualizers/linear-traces";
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

export function LinkedListVisualizer() {
  const [raw, setRaw] = React.useState("1, 2, 3, 4, 5");
  const [nums, setNums] = React.useState([1, 2, 3, 4, 5]);
  const [mode, setMode] = React.useState<"reverse" | "cycle-detect">("reverse");

  const trace = React.useMemo(() => generateLinkedListTrace(nums, mode), [nums, mode]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["linked-list"];

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setNums(parseNums(raw, [1, 2, 3, 4, 5]));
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
          <form onSubmit={apply} className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-48 flex-col gap-1">
              <span className="font-mono text-micro uppercase text-ink-subtle">List Nodes</span>
              <Input value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Linked list nodes" />
            </label>
            <Button type="submit" size="sm" variant="secondary">
              Apply
            </Button>
          </form>
          <div className="flex gap-1.5">
            {(["reverse", "cycle-detect"] as const).map((m) => (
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
                {m === "reverse" ? "Reverse (prev/curr)" : "Cycle (slow/fast)"}
              </Button>
            ))}
          </div>
        </div>
      }
    >
      {(step) => <LinkedListStage state={step.state} />}
    </VisualizerShell>
  );
}

function LinkedListStage({ state }: { state: LinkedListState }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {state.nodes.map((val, idx) => {
        const isHighlighted = state.highlighted.includes(idx);
        const isReversed = state.reversedEdges.includes(idx);
        const ptrs = Object.entries(state.pointers)
          .filter(([, p]) => p === idx)
          .map(([k]) => k);

        return (
          <React.Fragment key={idx}>
            <div className="flex flex-col items-center gap-1">
              <div
                className={cn(
                  "flex min-w-14 flex-col items-center rounded-sm border px-3 py-2 font-mono",
                  isHighlighted
                    ? "border-phase-1 bg-phase-1/20 text-ink"
                    : "border-hairline bg-panel text-ink-muted",
                )}
              >
                <span className="text-body font-semibold">{val}</span>
                <span className="text-micro text-ink-subtle">#{idx}</span>
              </div>
              <div className="flex min-h-5 flex-wrap gap-1">
                {ptrs.map((p) => (
                  <Badge key={p} variant="phase-5">
                    {p}
                  </Badge>
                ))}
              </div>
            </div>
            {idx < state.nodes.length - 1 ? (
              <ArrowRight
                className={cn(
                  "size-4 shrink-0 transition-transform",
                  isReversed ? "rotate-180 text-phase-2" : "text-ink-subtle",
                )}
              />
            ) : state.cycleTarget !== null ? (
              <Badge variant="phase-4">-&gt; #{state.cycleTarget}</Badge>
            ) : (
              <span className="font-mono text-micro text-ink-subtle">-&gt; null</span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

export function StackQueueVisualizer() {
  const [raw, setRaw] = React.useState("2, 1, 5, 6, 2, 3");
  const [nums, setNums] = React.useState([2, 1, 5, 6, 2, 3]);
  const [mode, setMode] = React.useState<"monotonic-stack" | "queue">("monotonic-stack");

  const trace = React.useMemo(() => generateStackQueueTrace(nums, mode), [nums, mode]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["monotonic-stack"];

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setNums(parseNums(raw, [2, 1, 5, 6, 2, 3]));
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
          <form onSubmit={apply} className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-48 flex-col gap-1">
              <span className="font-mono text-micro uppercase text-ink-subtle">Input Values</span>
              <Input value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Stack or queue values" />
            </label>
            <Button type="submit" size="sm" variant="secondary">
              Apply
            </Button>
          </form>
          <div className="flex gap-1.5">
            {(["monotonic-stack", "queue"] as const).map((m) => (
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
                {m === "monotonic-stack" ? "Monotonic Stack" : "FIFO Queue"}
              </Button>
            ))}
          </div>
        </div>
      }
    >
      {(step) => <StackQueueStage state={step.state} />}
    </VisualizerShell>
  );
}

function StackQueueStage({ state }: { state: StackQueueState }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-2">
        <div className="font-mono text-micro uppercase text-ink-subtle">Input & Output</div>
        <div className="flex flex-wrap gap-2">
          {state.input.map((v, idx) => (
            <div
              key={idx}
              className={cn(
                "rounded-sm border px-2.5 py-1.5 font-mono text-caption",
                state.activeIndex === idx
                  ? "border-phase-1 bg-phase-1/20 text-ink"
                  : "border-hairline bg-panel text-ink-muted",
              )}
            >
              {v}
              <span className="ml-1 text-micro text-ink-subtle">#{idx}</span>
            </div>
          ))}
        </div>
        <div className="font-mono text-caption text-ink">
          {state.mode === "monotonic-stack" ? "NGE Result: " : "Dequeued: "}[{state.result.join(", ")}]
        </div>
      </div>

      <div className="space-y-2">
        <div className="font-mono text-micro uppercase text-ink-subtle">
          {state.mode === "monotonic-stack" ? "Stack (Bottom -> Top)" : "Queue (Front -> Back)"}
        </div>
        <div className="flex min-h-14 flex-wrap items-center gap-2 rounded-sm border border-hairline bg-panel p-2.5">
          {state.container.length === 0 ? (
            <span className="font-mono text-caption text-ink-subtle">Empty</span>
          ) : (
            state.container.map((item, idx) => (
              <Badge key={`${item.index}-${idx}`} variant="phase-2">
                {item.value}@{item.index}
              </Badge>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
