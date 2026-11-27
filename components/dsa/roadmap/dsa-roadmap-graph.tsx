"use client";

import React from "react";
import {
  Background,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { CheckIcon } from "lucide-react";

import { PhaseFlowEdge } from "@/components/graph/phase-flow-edge";
import { useTheme } from "@/components/theme/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DSAPhase } from "@/content/dsa/schema";
import { phaseBadgeVariant, phaseColorVar } from "@/lib/phase-color";
import { isDarkTheme } from "@/lib/theme/config";
import { cn } from "@/lib/utils";
import { sequenceBadgeLabel, type RoadmapSequenceModel, type TopicSequenceEntry } from "./sequence";

type DSAPhaseHeaderData = {
  order: number;
  title: string;
  percent: number;
};

type DSATopicNodeData = {
  entry: TopicSequenceEntry;
  onSelectTopic: (topicId: string) => void;
};

function DSAPhaseHeaderNode({ data }: NodeProps) {
  const { order, title, percent } = data as unknown as DSAPhaseHeaderData;
  return (
    <div className="w-[260px] select-none">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-micro tracking-[0.14em] text-ink-subtle uppercase">
          Phase {String(order).padStart(2, "0")}
        </p>
        <span className="font-mono text-micro text-ink-muted tabular-nums">
          {Math.round(percent)}%
        </span>
      </div>
      <p className="mt-1 line-clamp-2 font-display text-body-lg leading-tight font-semibold tracking-[-0.02em] text-ink">
        {title}
      </p>
    </div>
  );
}

function DSATopicNode({ data }: NodeProps) {
  const { entry, onSelectTopic } = data as unknown as DSATopicNodeData;
  const { topic, phase, state, progress } = entry;
  const phaseAccent = phaseColorVar(phase.order);
  const badgeVariant = phaseBadgeVariant(phase.order);
  const done = state === "completed";

  return (
    <div
      className="relative w-[260px]"
      style={{ "--node-accent": phaseAccent } as React.CSSProperties}
    >
      <Handle
        id="target-top"
        type="target"
        position={Position.Top}
        isConnectable={false}
        className="size-1! min-h-0! min-w-0! border-0! bg-transparent!"
      />
      <Handle
        id="target-left"
        type="target"
        position={Position.Left}
        isConnectable={false}
        className="size-1! min-h-0! min-w-0! border-0! bg-transparent!"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => onSelectTopic(topic.id)}
        className={cn(
          "flex h-auto min-h-[118px] w-full flex-col items-stretch justify-start rounded-sm border p-3.5 text-left font-sans tracking-normal whitespace-normal normal-case shadow-sm transition-colors duration-150",
          done
            ? "border-[var(--node-accent)] bg-[color-mix(in_oklch,var(--node-accent)_10%,transparent)]"
            : state === "current"
              ? "border-[var(--node-accent)] bg-raised"
              : "border-hairline bg-panel hover:border-hairline-strong",
        )}
      >
        <div className="mb-1.5 flex w-full items-center justify-between gap-2">
          <span className="font-mono text-micro text-ink-subtle tabular-nums">
            {String(phase.order).padStart(2, "0")}.{String(topic.order).padStart(2, "0")}
          </span>
          <Badge variant={state === "current" ? badgeVariant : "outline"}>
            {sequenceBadgeLabel(state)}
          </Badge>
        </div>
        <h3 className="line-clamp-2 font-display text-body leading-tight font-semibold tracking-[-0.01em] text-ink">
          {topic.title}
        </h3>
        <div className="mt-2.5 flex w-full items-center justify-between gap-2 font-mono text-micro text-ink-muted tabular-nums">
          <span>
            {progress.problemsTotal > 0
              ? `${progress.problemsSolved}/${progress.problemsTotal} probs`
              : `${topic.subtopics.length} subtopics`}
          </span>
          {done ? <CheckIcon className="size-3.5 text-[var(--node-accent)]" aria-hidden="true" /> : null}
        </div>
      </Button>
      <Handle
        id="source-right"
        type="source"
        position={Position.Right}
        isConnectable={false}
        className="size-1! min-h-0! min-w-0! border-0! bg-transparent!"
      />
      <Handle
        id="source-bottom"
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="size-1! min-h-0! min-w-0! border-0! bg-transparent!"
      />
    </div>
  );
}

const nodeTypes = {
  "dsa-phase-header": DSAPhaseHeaderNode,
  "dsa-topic": DSATopicNode,
};

const edgeTypes = {
  "phase-flow": PhaseFlowEdge,
};

function buildDSAGraph(
  phases: DSAPhase[],
  sequence: RoadmapSequenceModel,
  onSelectTopic: (topicId: string) => void,
): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  const colWidth = 320;
  const rowHeight = 160;
  let prevPhaseLastTopicId: string | null = null;

  phases.forEach((phase, phaseIndex) => {
    const x = phaseIndex * colWidth;
    const summary = sequence.phaseSummaries.get(phase.id);
    nodes.push({
      id: `phase-header-${phase.id}`,
      type: "dsa-phase-header",
      position: { x, y: 0 },
      data: {
        order: phase.order,
        title: phase.title,
        percent: summary?.percent ?? 0,
      },
      draggable: false,
      selectable: false,
    });

    let prevTopicId: string | null = null;
    phase.topics.forEach((topic, topicIndex) => {
      const entry = sequence.entriesByTopicId.get(topic.id);
      if (!entry) return;
      const nodeId = `topic-${topic.id}`;
      nodes.push({
        id: nodeId,
        type: "dsa-topic",
        position: { x, y: 90 + topicIndex * rowHeight },
        data: { entry, onSelectTopic },
        draggable: false,
      });

      if (prevTopicId) {
        edges.push({
          id: `edge-${prevTopicId}-${nodeId}`,
          source: prevTopicId,
          target: nodeId,
          sourceHandle: "source-bottom",
          targetHandle: "target-top",
          type: "phase-flow",
          data: { phaseOrder: phase.order },
        });
      } else if (prevPhaseLastTopicId) {
        edges.push({
          id: `edge-${prevPhaseLastTopicId}-${nodeId}`,
          source: prevPhaseLastTopicId,
          target: nodeId,
          sourceHandle: "source-right",
          targetHandle: "target-left",
          type: "phase-flow",
          data: { phaseOrder: phase.order },
        });
      }
      prevTopicId = nodeId;
    });

    if (prevTopicId) {
      prevPhaseLastTopicId = prevTopicId;
    }
  });

  return { nodes, edges };
}

export function DSARoadmapGraph({
  phases,
  sequence,
  onSelectTopic,
}: {
  phases: DSAPhase[];
  sequence: RoadmapSequenceModel;
  onSelectTopic: (topicId: string) => void;
}) {
  const { resolvedTheme } = useTheme();
  const { nodes, edges } = React.useMemo(
    () => buildDSAGraph(phases, sequence, onSelectTopic),
    [phases, sequence, onSelectTopic],
  );

  const handleInit = React.useCallback((instance: ReactFlowInstance) => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      instance.setViewport({ x: 16, y: 16, zoom: 0.65 });
    }
  }, []);

  return (
    <section className="border-t border-hairline pt-4 md:pt-6">
      <div className="relative flex h-[62dvh] min-h-[440px] w-full overflow-hidden rounded-sm border border-hairline bg-panel md:h-[700px]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.12, minZoom: 0.45 }}
          defaultViewport={{ x: 0, y: 0, zoom: 0.85 }}
          minZoom={0.25}
          maxZoom={1.75}
          nodesDraggable={false}
          nodesConnectable={false}
          colorMode={isDarkTheme(resolvedTheme) ? "dark" : "light"}
          onInit={handleInit}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={16} offset={[0, 0]} />
        </ReactFlow>
      </div>
      <p className="mt-2 font-mono text-micro tracking-[0.1em] text-ink-subtle uppercase">
        Drag to pan · scroll or pinch to zoom · click any topic node for details
      </p>
    </section>
  );
}
