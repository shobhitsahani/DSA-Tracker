"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  generateBinaryTreeTrace,
  generateBstTrace,
  generateHeapTrace,
  type BinaryTreeState,
  type HeapState,
} from "@/lib/dsa/visualizers/tree-heap-traces";
import { VISUALIZER_METADATA } from "@/lib/dsa/visualizers";
import { cn } from "@/lib/utils";
import { VisualizerShell, useVisualizerPlayback } from "./VisualizerShell";

function parseTreeInput(raw: string): Array<number | null> {
  const parts = raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => (s.toLowerCase() === "null" ? null : Number(s)))
    .filter((v) => v === null || Number.isFinite(v));
  return parts.length > 0 ? parts : [1, 2, 3, 4, 5, 6, 7];
}

function parseNums(raw: string, fallback: number[]): number[] {
  const nums = raw
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return nums.length > 0 ? nums : fallback;
}

export function BinaryTreeVisualizer({ mode }: { mode: "binary-tree" | "bst" }) {
  const [rawTree, setRawTree] = React.useState(mode === "bst" ? "8, 3, 10, 1, 6, 14" : "1, 2, 3, 4, 5, 6, 7");
  const [targetRaw, setTargetRaw] = React.useState("6");
  const [traversal, setTraversal] = React.useState<"preorder" | "inorder" | "postorder" | "bfs">("inorder");
  const [appliedTree, setAppliedTree] = React.useState(rawTree);
  const [appliedTarget, setAppliedTarget] = React.useState(6);

  const trace = React.useMemo(() => {
    if (mode === "bst") {
      return generateBstTrace(parseNums(appliedTree, [8, 3, 10, 1, 6, 14]), appliedTarget);
    }
    return generateBinaryTreeTrace(parseTreeInput(appliedTree), traversal);
  }, [mode, appliedTree, appliedTarget, traversal]);

  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA[mode];

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedTree(rawTree);
    setAppliedTarget(Number(targetRaw) || 6);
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
          <form onSubmit={handleApply} className="flex flex-wrap items-end gap-2">
            <label className="flex min-w-52 flex-col gap-1">
              <span className="font-mono text-micro uppercase text-ink-subtle">
                {mode === "bst" ? "Insert Order" : "Level-Order Nodes"}
              </span>
              <Input value={rawTree} onChange={(e) => setRawTree(e.target.value)} aria-label="Tree nodes" />
            </label>
            {mode === "bst" ? (
              <label className="flex w-24 flex-col gap-1">
                <span className="font-mono text-micro uppercase text-ink-subtle">Target</span>
                <Input value={targetRaw} onChange={(e) => setTargetRaw(e.target.value)} aria-label="BST target" />
              </label>
            ) : null}
            <Button type="submit" size="sm" variant="secondary">
              Apply
            </Button>
          </form>
          {mode === "binary-tree" ? (
            <div className="flex flex-wrap gap-1.5">
              {(["preorder", "inorder", "postorder", "bfs"] as const).map((t) => (
                <Button
                  key={t}
                  type="button"
                  size="xs"
                  variant={traversal === t ? "default" : "outline"}
                  onClick={() => {
                    setTraversal(t);
                    playback.reset();
                  }}
                >
                  {t.toUpperCase()}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      {(step) => <TreeSvgStage state={step.state} />}
    </VisualizerShell>
  );
}

function TreeSvgStage({ state }: { state: BinaryTreeState }) {
  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  return (
    <div className="space-y-3">
      <svg viewBox="0 0 100 66" className="h-56 w-full rounded-sm bg-panel" role="img" aria-label="Binary tree diagram">
        {state.nodes.map((node) => {
          const y1 = 10 + node.depth * 16;
          return [node.left, node.right].map((childId, idx) => {
            if (childId === null) return null;
            const child = nodeMap.get(childId);
            if (!child) return null;
            const y2 = 10 + child.depth * 16;
            return (
              <line
                key={`${node.id}-${childId}-${idx}`}
                x1={node.x}
                y1={y1}
                x2={child.x}
                y2={y2}
                stroke="var(--hairline-strong)"
                strokeWidth="0.6"
              />
            );
          });
        })}
        {state.nodes.map((node) => {
          const y = 10 + node.depth * 16;
          const isActive = state.activeNodeId === node.id;
          const isVisited = state.visitedIds.includes(node.id);
          return (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={y}
                r="4.6"
                fill={
                  isActive
                    ? "var(--phase-1)"
                    : isVisited
                      ? "var(--phase-2)"
                      : "var(--raised)"
                }
                stroke={isActive ? "var(--ink)" : "var(--hairline-strong)"}
                strokeWidth="0.7"
              />
              <text
                x={node.x}
                y={y + 1.2}
                textAnchor="middle"
                fontSize="3.4"
                fontFamily="monospace"
                fill={isActive || isVisited ? "var(--phase-contrast)" : "var(--ink)"}
              >
                {node.value}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-micro uppercase text-ink-subtle">Order:</span>
        {state.order.length === 0 ? (
          <span className="font-mono text-caption text-ink-subtle">[]</span>
        ) : (
          state.order.map((val, idx) => (
            <Badge key={`${val}-${idx}`} variant="phase-1">
              {val}
            </Badge>
          ))
        )}
      </div>
    </div>
  );
}

export function HeapVisualizer() {
  const [raw, setRaw] = React.useState("9, 4, 7, 1, 8, 2");
  const [extractsRaw, setExtractsRaw] = React.useState("2");
  const [nums, setNums] = React.useState([9, 4, 7, 1, 8, 2]);
  const [extracts, setExtracts] = React.useState(2);

  const trace = React.useMemo(() => generateHeapTrace(nums, extracts), [nums, extracts]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA.heap;

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    setNums(parseNums(raw, [9, 4, 7, 1, 8, 2]));
    setExtracts(Math.max(0, Math.min(6, Number(extractsRaw) || 0)));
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
            <span className="font-mono text-micro uppercase text-ink-subtle">Insert Sequence</span>
            <Input value={raw} onChange={(e) => setRaw(e.target.value)} aria-label="Heap insert values" />
          </label>
          <label className="flex w-28 flex-col gap-1">
            <span className="font-mono text-micro uppercase text-ink-subtle">Extracts</span>
            <Input value={extractsRaw} onChange={(e) => setExtractsRaw(e.target.value)} aria-label="Extract count" />
          </label>
          <Button type="submit" size="sm" variant="secondary">
            Apply
          </Button>
        </form>
      }
    >
      {(step) => <HeapStage state={step.state} />}
    </VisualizerShell>
  );
}

function HeapStage({ state }: { state: HeapState }) {
  return (
    <div className="space-y-3">
      <div className="font-mono text-micro uppercase text-ink-subtle">Heap Array (0-indexed)</div>
      <div className="flex flex-wrap gap-2">
        {state.heap.length === 0 ? (
          <span className="font-mono text-caption text-ink-subtle">Empty Heap</span>
        ) : (
          state.heap.map((val, idx) => (
            <div
              key={idx}
              className={cn(
                "flex min-w-12 flex-col items-center rounded-sm border px-3 py-2 font-mono",
                state.highlighted.includes(idx)
                  ? "border-phase-1 bg-phase-1/20 text-ink"
                  : idx === 0
                    ? "border-phase-2 bg-phase-2/15 text-ink"
                    : "border-hairline bg-panel text-ink-muted",
              )}
            >
              <span className="text-body font-semibold">{val}</span>
              <span className="text-micro text-ink-subtle">[{idx}]</span>
            </div>
          ))
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-2">
        <span className="font-mono text-micro uppercase text-ink-subtle">Extracted Min:</span>
        {state.extracted.length === 0 ? (
          <span className="font-mono text-caption text-ink-subtle">none</span>
        ) : (
          state.extracted.map((v, i) => (
            <Badge key={`${v}-${i}`} variant="phase-3">
              {v}
            </Badge>
          ))
        )}
      </div>
    </div>
  );
}
