"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  generateGraphTraversalTrace,
  generateUnionFindTopoTrace,
  type GraphTraversalState,
  type UnionFindTopoState,
} from "@/lib/dsa/visualizers/graph-traces";
import {
  generateTrieBitShortestPathTrace,
  type TrieDijkstraState,
} from "@/lib/dsa/visualizers/recursion-dp-traces";
import { VISUALIZER_METADATA } from "@/lib/dsa/visualizers";
import { cn } from "@/lib/utils";
import { VisualizerShell, useVisualizerPlayback } from "./VisualizerShell";

export function GraphTraversalVisualizer() {
  const [mode, setMode] = React.useState<"bfs" | "dfs" | "grid-bfs">("bfs");
  const [startNode, setStartNode] = React.useState("A");

  const trace = React.useMemo(() => generateGraphTraversalTrace(mode, startNode), [mode, startNode]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["graph-traversal"];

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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["bfs", "dfs", "grid-bfs"] as const).map((m) => (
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
                {m.toUpperCase()}
              </Button>
            ))}
          </div>
          {mode !== "grid-bfs" ? (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-micro uppercase text-ink-subtle">Start:</span>
              {["A", "B", "C", "D"].map((n) => (
                <Button
                  key={n}
                  type="button"
                  size="xs"
                  variant={startNode === n ? "secondary" : "ghost"}
                  onClick={() => {
                    setStartNode(n);
                    playback.reset();
                  }}
                >
                  {n}
                </Button>
              ))}
            </div>
          ) : null}
        </div>
      }
    >
      {(step) => <GraphStage state={step.state} />}
    </VisualizerShell>
  );
}

function GraphStage({ state }: { state: GraphTraversalState }) {
  if (state.mode === "grid-bfs" && state.grid) {
    return (
      <div className="flex flex-col items-start gap-3">
        <div className="grid grid-cols-4 gap-1.5">
          {state.grid.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isActive = state.gridActive?.[0] === r && state.gridActive?.[1] === c;
              const isVisited = state.gridVisited?.includes(key);
              return (
                <div
                  key={key}
                  className={cn(
                    "flex size-11 items-center justify-center rounded-sm border font-mono text-caption",
                    cell === 0
                      ? "border-hairline bg-field text-ink-subtle"
                      : isActive
                        ? "border-phase-1 bg-phase-1/25 text-ink"
                        : isVisited
                          ? "border-phase-2 bg-phase-2/15 text-ink"
                          : "border-hairline bg-panel text-ink-muted",
                  )}
                >
                  {cell === 0 ? "#" : `${r},${c}`}
                </div>
              );
            }),
          )}
        </div>
      </div>
    );
  }

  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  return (
    <div className="space-y-3">
      <svg viewBox="0 0 100 92" className="h-56 w-full rounded-sm bg-panel" role="img" aria-label="Graph diagram">
        {state.edges.map(([u, v]) => {
          const nu = nodeMap.get(u);
          const nv = nodeMap.get(v);
          if (!nu || !nv) return null;
          return (
            <line
              key={`${u}-${v}`}
              x1={nu.x}
              y1={nu.y}
              x2={nv.x}
              y2={nv.y}
              stroke="var(--hairline-strong)"
              strokeWidth="0.7"
            />
          );
        })}
        {state.nodes.map((n) => {
          const isActive = state.activeNode === n.id;
          const isVisited = state.visited.includes(n.id);
          const inFrontier = state.frontier.includes(n.id);
          return (
            <g key={n.id}>
              <circle
                cx={n.x}
                cy={n.y}
                r="6"
                fill={
                  isActive
                    ? "var(--phase-1)"
                    : isVisited
                      ? "var(--phase-2)"
                      : inFrontier
                        ? "var(--phase-3)"
                        : "var(--raised)"
                }
                stroke="var(--hairline-strong)"
                strokeWidth="0.7"
              />
              <text
                x={n.x}
                y={n.y + 1.4}
                textAnchor="middle"
                fontSize="4"
                fontFamily="monospace"
                fill={isActive || isVisited || inFrontier ? "var(--phase-contrast)" : "var(--ink)"}
              >
                {n.id}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function UnionFindTopoVisualizer() {
  const [mode, setMode] = React.useState<"union-find" | "topo-sort">("union-find");
  const trace = React.useMemo(() => generateUnionFindTopoTrace(mode), [mode]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["union-find-topo"];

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
        <div className="flex gap-1.5">
          {(["union-find", "topo-sort"] as const).map((m) => (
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
              {m === "union-find" ? "Union-Find (DSU)" : "Topological Sort (Kahn)"}
            </Button>
          ))}
        </div>
      }
    >
      {(step) => <UnionFindStage state={step.state} />}
    </VisualizerShell>
  );
}

function UnionFindStage({ state }: { state: UnionFindTopoState }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {state.nodes.map((node, idx) => {
          const isActive = state.activePair?.includes(idx);
          return (
            <div
              key={node}
              className={cn(
                "flex min-w-16 flex-col items-center rounded-sm border px-3 py-2 font-mono",
                isActive ? "border-phase-1 bg-phase-1/20 text-ink" : "border-hairline bg-panel text-ink-muted",
              )}
            >
              <span className="text-body font-semibold">Node {node}</span>
              {state.parent ? (
                <span className="text-micro text-ink-subtle">parent: {state.parent[idx]}</span>
              ) : null}
              {state.indegree ? (
                <span className="text-micro text-ink-subtle">in: {state.indegree[idx]}</span>
              ) : null}
            </div>
          );
        })}
      </div>
      {state.order ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-2">
          <span className="font-mono text-micro uppercase text-ink-subtle">Topo Order:</span>
          {state.order.map((o, i) => (
            <Badge key={`${o}-${i}`} variant="phase-2">
              {o}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function TrieShortestPathVisualizer() {
  const [mode, setMode] = React.useState<"dijkstra" | "trie">("dijkstra");
  const [wordsRaw, setWordsRaw] = React.useState("cat, car, dog");
  const [words, setWords] = React.useState(["cat", "car", "dog"]);

  const trace = React.useMemo(() => generateTrieBitShortestPathTrace(mode, words), [mode, words]);
  const playback = useVisualizerPlayback(trace.steps.length);
  const meta = VISUALIZER_METADATA["trie-bit-shortest-path"];

  const applyWords = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = wordsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length > 0) {
      setWords(parsed);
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex gap-1.5">
            {(["dijkstra", "trie"] as const).map((m) => (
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
                {m === "dijkstra" ? "Dijkstra Shortest Path" : "Trie Prefix Tree"}
              </Button>
            ))}
          </div>
          {mode === "trie" ? (
            <form onSubmit={applyWords} className="flex items-end gap-2">
              <Input value={wordsRaw} onChange={(e) => setWordsRaw(e.target.value)} aria-label="Trie words" />
              <Button type="submit" size="sm" variant="secondary">
                Apply
              </Button>
            </form>
          ) : null}
        </div>
      }
    >
      {(step) => <TrieDijkstraStage state={step.state} />}
    </VisualizerShell>
  );
}

function TrieDijkstraStage({ state }: { state: TrieDijkstraState }) {
  if (state.mode === "trie") {
    return (
      <div className="flex flex-wrap gap-2">
        {(state.insertedPrefixes ?? []).length === 0 ? (
          <span className="font-mono text-caption text-ink-subtle">Root only</span>
        ) : (
          state.insertedPrefixes?.map((p) => (
            <Badge key={p} variant={state.activeNode?.startsWith(p) ? "phase-1" : "outline"}>
              {p}
            </Badge>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(state.distances ?? {}).map(([node, d]) => {
        const isSettled = state.settled?.includes(node);
        const isActive = state.activeNode === node;
        return (
          <div
            key={node}
            className={cn(
              "flex min-w-20 flex-col items-center rounded-sm border px-3 py-2 font-mono",
              isActive
                ? "border-phase-1 bg-phase-1/20 text-ink"
                : isSettled
                  ? "border-phase-2 bg-phase-2/15 text-ink"
                  : "border-hairline bg-panel text-ink-muted",
            )}
          >
            <span className="text-body font-semibold">{node}</span>
            <span className="text-micro text-ink-subtle">dist: {d === Infinity ? "inf" : d}</span>
          </div>
        );
      })}
    </div>
  );
}
