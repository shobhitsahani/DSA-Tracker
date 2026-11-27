"use client";

import * as React from "react";
import type { DSAVisualizerId } from "@/content/dsa/schema";
import { ArrayAlgorithmVisualizer, SortingIntervalsVisualizer } from "./ArrayVisualizer";
import {
  GraphTraversalVisualizer,
  TrieShortestPathVisualizer,
  UnionFindTopoVisualizer,
} from "./GraphVisualizer";
import { LinkedListVisualizer, StackQueueVisualizer } from "./LinearVisualizer";
import {
  BacktrackingVisualizer,
  ComplexityCurvesVisualizer,
  Dp1dVisualizer,
  Dp2dVisualizer,
} from "./RecursionDpVisualizer";
import { BinaryTreeVisualizer, HeapVisualizer } from "./TreeHeapVisualizer";

export const VisualizerRegistry: Record<DSAVisualizerId, React.ComponentType> = {
  "complexity-curves": ComplexityCurvesVisualizer,
  "array-hash": () => <ArrayAlgorithmVisualizer variant="array-hash" />,
  "two-pointers": () => <ArrayAlgorithmVisualizer variant="two-pointers" />,
  "sliding-window": () => <ArrayAlgorithmVisualizer variant="sliding-window" />,
  "prefix-sum": () => <ArrayAlgorithmVisualizer variant="prefix-sum" />,
  "binary-search": () => <ArrayAlgorithmVisualizer variant="binary-search" />,
  "sorting-intervals": SortingIntervalsVisualizer,
  "monotonic-stack": StackQueueVisualizer,
  "linked-list": LinkedListVisualizer,
  "binary-tree": () => <BinaryTreeVisualizer mode="binary-tree" />,
  bst: () => <BinaryTreeVisualizer mode="bst" />,
  heap: HeapVisualizer,
  "backtracking-tree": BacktrackingVisualizer,
  "graph-traversal": GraphTraversalVisualizer,
  "union-find-topo": UnionFindTopoVisualizer,
  greedy: () => <ArrayAlgorithmVisualizer variant="greedy" />,
  "dp-1d": Dp1dVisualizer,
  "dp-2d": Dp2dVisualizer,
  "trie-bit-shortest-path": TrieShortestPathVisualizer,
};

export function DSAVisualizer({ visualizerId }: { visualizerId: DSAVisualizerId }) {
  const Component = VisualizerRegistry[visualizerId];
  return <Component />;
}
