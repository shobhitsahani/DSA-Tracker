import { describe, expect, it } from "vitest";
import { dsaVisualizerIdSchema } from "@/content/dsa/schema";
import {
  VISUALIZER_METADATA,
  generateArrayHashTrace,
  generateBacktrackingTrace,
  generateBinarySearchTrace,
  generateBinaryTreeTrace,
  generateBstTrace,
  generateComplexityCurvesTrace,
  generateDp1dTrace,
  generateDp2dTrace,
  generateGraphTraversalTrace,
  generateHeapTrace,
  generateKadaneTrace,
  generateLinkedListTrace,
  generatePrefixSumTrace,
  generateSlidingWindowTrace,
  generateSortingIntervalsTrace,
  generateStackQueueTrace,
  generateTrieBitShortestPathTrace,
  generateTwoPointersTrace,
  generateUnionFindTopoTrace,
  type VisualizerTrace,
} from "@/lib/dsa/visualizers";
import { VisualizerRegistry } from "@/components/dsa/visualizers/VisualizerRegistry";

function assertTraceInvariants<T>(trace: VisualizerTrace<T>) {
  expect(trace.steps.length).toBeGreaterThan(0);
  expect(trace.complexity.time.length).toBeGreaterThan(0);
  expect(trace.complexity.space.length).toBeGreaterThan(0);
  trace.steps.forEach((step, idx) => {
    expect(step.index).toBe(idx);
    expect(step.operation.length).toBeGreaterThan(0);
    expect(step.caption.length).toBeGreaterThan(0);
    expect(Array.isArray(step.variables)).toBe(true);
  });
}

describe("DSA Visualizers Registry & Metadata", () => {
  it("covers every DSAVisualizerId in schema metadata and component registry", () => {
    const allIds = dsaVisualizerIdSchema.options;
    expect(allIds).toHaveLength(19);
    for (const id of allIds) {
      expect(VISUALIZER_METADATA[id]).toBeDefined();
      expect(VISUALIZER_METADATA[id].id).toBe(id);
      expect(typeof VisualizerRegistry[id]).toBe("function");
    }
  });
});

describe("Kadane's Algorithm Trace Generator", () => {
  it("computes max_sum, best bounds, and extend/reset decisions on classic mixed input", () => {
    const input = [-2, 1, -3, 4, -1, 2, 1, -5, 4];
    const t1 = generateKadaneTrace(input);
    const t2 = generateKadaneTrace(input);

    expect(t1).toEqual(t2);
    assertTraceInvariants(t1);

    const last = t1.steps[t1.steps.length - 1]!;
    expect(last.state.kadane?.maxSum).toBe(6);
    expect(last.state.kadane?.bestStart).toBe(3);
    expect(last.state.kadane?.bestEnd).toBe(6);

    const ops = new Set(t1.steps.map((s) => s.operation));
    expect(ops.has("RESET")).toBe(true);
    expect(ops.has("EXTEND")).toBe(true);
  });

  it("handles all-negative arrays without clamping max_sum to 0", () => {
    const trace = generateKadaneTrace([-5, -2, -8, -1, -4]);
    assertTraceInvariants(trace);

    const last = trace.steps[trace.steps.length - 1]!;
    expect(last.state.kadane?.maxSum).toBe(-1);
    expect(last.state.kadane?.bestStart).toBe(3);
    expect(last.state.kadane?.bestEnd).toBe(3);
  });

  it("handles single-element negative and empty arrays safely", () => {
    const single = generateKadaneTrace([-7]);
    assertTraceInvariants(single);
    expect(single.steps[single.steps.length - 1]!.state.kadane?.maxSum).toBe(-7);

    const empty = generateKadaneTrace([]);
    assertTraceInvariants(empty);
  });
});

describe("Deterministic Trace Generators & Edge Cases", () => {
  it("generates deterministic array, two-pointer, sliding-window, prefix-sum, and binary-search traces", () => {
    const ah1 = generateArrayHashTrace([2, 7, 11, 15], 9);
    const ah2 = generateArrayHashTrace([2, 7, 11, 15], 9);
    expect(ah1).toEqual(ah2);
    assertTraceInvariants(ah1);
    expect(ah1.steps[ah1.steps.length - 1]!.operation).toBe("MATCH");

    const tp = generateTwoPointersTrace([8, 1, 6, 3, 4], 10);
    assertTraceInvariants(tp);
    expect(tp.steps[tp.steps.length - 1]!.operation).toBe("MATCH");

    const sw = generateSlidingWindowTrace([2, 1, 5, 1, 3, 2], 3);
    assertTraceInvariants(sw);
    expect(sw.steps[sw.steps.length - 1]!.state.bestRange).toEqual([2, 4]);

    const swEdge = generateSlidingWindowTrace([1, 2], 5);
    assertTraceInvariants(swEdge);

    const ps = generatePrefixSumTrace([3, 1, 4, 1, 5], 1, 3);
    assertTraceInvariants(ps);
    expect(ps.steps[ps.steps.length - 1]!.variables.find((v) => v.name === "rangeSum")?.value).toBe("6");

    const bsFound = generateBinarySearchTrace([2, 5, 8, 12, 16], 12);
    assertTraceInvariants(bsFound);
    expect(bsFound.steps[bsFound.steps.length - 1]!.operation).toBe("FOUND");

    const bsMiss = generateBinarySearchTrace([2, 5, 8], 99);
    assertTraceInvariants(bsMiss);
    expect(bsMiss.steps[bsMiss.steps.length - 1]!.operation).toBe("NOT_FOUND");

    const intervals = generateSortingIntervalsTrace([
      [8, 10],
      [1, 3],
      [2, 6],
    ]);
    assertTraceInvariants(intervals);
    expect(intervals.steps[intervals.steps.length - 1]!.state.merged).toEqual([
      [1, 6],
      [8, 10],
    ]);
  });

  it("generates linear, tree, heap, graph, recursion, and DP traces", () => {
    assertTraceInvariants(generateLinkedListTrace([1, 2, 3, 4], "reverse"));
    assertTraceInvariants(generateLinkedListTrace([1, 2, 3, 4], "cycle-detect"));
    assertTraceInvariants(generateStackQueueTrace([2, 1, 5, 6, 2, 3], "monotonic-stack"));
    assertTraceInvariants(generateStackQueueTrace([10, 20, 30], "queue"));

    for (const trav of ["preorder", "inorder", "postorder", "bfs"] as const) {
      const bt = generateBinaryTreeTrace([1, 2, 3, 4, 5], trav);
      assertTraceInvariants(bt);
      expect(bt.steps[bt.steps.length - 1]!.state.order).toHaveLength(5);
    }

    const bst = generateBstTrace([8, 3, 10, 1, 6], 6);
    assertTraceInvariants(bst);
    expect(bst.steps[bst.steps.length - 1]!.operation).toBe("FOUND");

    const heap = generateHeapTrace([9, 4, 7, 1, 8, 2], 2);
    assertTraceInvariants(heap);
    expect(heap.steps[heap.steps.length - 1]!.state.extracted).toEqual([1, 2]);

    assertTraceInvariants(generateGraphTraversalTrace("bfs", "A"));
    assertTraceInvariants(generateGraphTraversalTrace("dfs", "A"));
    assertTraceInvariants(generateGraphTraversalTrace("grid-bfs"));
    assertTraceInvariants(generateUnionFindTopoTrace("union-find"));
    assertTraceInvariants(generateUnionFindTopoTrace("topo-sort"));

    const subsets = generateBacktrackingTrace("subsets", [1, 2, 3]);
    assertTraceInvariants(subsets);
    expect(subsets.steps[subsets.steps.length - 1]!.state.solutions).toHaveLength(8);

    const nq = generateBacktrackingTrace("n-queens", 4);
    assertTraceInvariants(nq);
    expect(nq.steps[nq.steps.length - 1]!.state.solutions.length).toBeGreaterThanOrEqual(1);

    assertTraceInvariants(generateBacktrackingTrace("recursion-tree", 4));

    const dp1 = generateDp1dTrace([2, 7, 9, 3, 1]);
    assertTraceInvariants(dp1);
    expect(dp1.steps[dp1.steps.length - 1]!.state.dp[4]).toBe(12);

    const dp2 = generateDp2dTrace("abcde", "ace");
    assertTraceInvariants(dp2);
    expect(dp2.steps[dp2.steps.length - 1]!.state.table[5]![3]).toBe(3);

    assertTraceInvariants(generateTrieBitShortestPathTrace("dijkstra"));
    assertTraceInvariants(generateTrieBitShortestPathTrace("trie", ["cat", "car"]));
    assertTraceInvariants(generateComplexityCurvesTrace(16));
  });
});
