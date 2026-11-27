import type { DSAVisualizerId } from "@/content/dsa/schema";
import type { VisualizerMeta } from "./types";

export * from "./types";
export * from "./array-traces";
export * from "./linear-traces";
export * from "./tree-heap-traces";
export * from "./graph-traces";
export * from "./recursion-dp-traces";

export const VISUALIZER_METADATA: Record<DSAVisualizerId, VisualizerMeta> = {
  "complexity-curves": {
    id: "complexity-curves",
    title: "Big-O Complexity Curves",
    subtitle: "Compare operation growth across O(1), O(log n), O(n), O(n log n), and O(n^2).",
    defaultComplexity: { time: "O(1) .. O(n^2)", space: "O(1)" },
  },
  "array-hash": {
    id: "array-hash",
    title: "Array Pointer & Hash Map",
    subtitle: "Single-pass array scan with O(1) hash lookup for complements.",
    defaultComplexity: { time: "O(n)", space: "O(n)" },
  },
  "two-pointers": {
    id: "two-pointers",
    title: "Two Pointers",
    subtitle: "Converging L/R pointers on sorted arrays.",
    defaultComplexity: { time: "O(n)", space: "O(1)" },
  },
  "sliding-window": {
    id: "sliding-window",
    title: "Sliding Window",
    subtitle: "Maintain a contiguous window by adding right and dropping left.",
    defaultComplexity: { time: "O(n)", space: "O(1)" },
  },
  "prefix-sum": {
    id: "prefix-sum",
    title: "Prefix Sum",
    subtitle: "Precompute cumulative sums for O(1) range sum queries.",
    defaultComplexity: { time: "O(n) build, O(1) query", space: "O(n)" },
  },
  "binary-search": {
    id: "binary-search",
    title: "Binary Search",
    subtitle: "Halve sorted search bounds via lo, mid, and hi pointers.",
    defaultComplexity: { time: "O(log n)", space: "O(1)" },
  },
  "sorting-intervals": {
    id: "sorting-intervals",
    title: "Sorting & Merge Intervals",
    subtitle: "Sort intervals by start time and merge overlapping spans.",
    defaultComplexity: { time: "O(n log n)", space: "O(n)" },
  },
  "monotonic-stack": {
    id: "monotonic-stack",
    title: "Stack & Queue / Monotonic Stack",
    subtitle: "Resolve Next Greater Elements or FIFO queue processing.",
    defaultComplexity: { time: "O(n)", space: "O(n)" },
  },
  "linked-list": {
    id: "linked-list",
    title: "Linked List Pointers",
    subtitle: "In-place prev/curr/next reversal and Floyd's slow/fast cycle detection.",
    defaultComplexity: { time: "O(n)", space: "O(1)" },
  },
  "binary-tree": {
    id: "binary-tree",
    title: "Binary Tree Traversals",
    subtitle: "Step through Preorder, Inorder, Postorder DFS and Level-Order BFS.",
    defaultComplexity: { time: "O(n)", space: "O(h)" },
  },
  bst: {
    id: "bst",
    title: "Binary Search Tree",
    subtitle: "Ordered left/right branching to locate a target value.",
    defaultComplexity: { time: "O(h)", space: "O(1)" },
  },
  heap: {
    id: "heap",
    title: "Min-Heap & Heapify",
    subtitle: "Insert with sift-up and extract-min with heapify-down.",
    defaultComplexity: { time: "O(log n) per op", space: "O(n)" },
  },
  "backtracking-tree": {
    id: "backtracking-tree",
    title: "Recursion & Backtracking",
    subtitle: "Explore Subsets, N-Queens, and Fibonacci recursion call trees.",
    defaultComplexity: { time: "O(2^n) / O(N!)", space: "O(n)" },
  },
  "graph-traversal": {
    id: "graph-traversal",
    title: "Graph & Grid BFS / DFS",
    subtitle: "Explore adjacency-list BFS/DFS and 2D grid BFS.",
    defaultComplexity: { time: "O(V + E)", space: "O(V)" },
  },
  "union-find-topo": {
    id: "union-find-topo",
    title: "Union-Find & Topological Sort",
    subtitle: "Disjoint-set union with path compression and Kahn's BFS ordering.",
    defaultComplexity: { time: "O(V + E)", space: "O(V)" },
  },
  greedy: {
    id: "greedy",
    title: "Kadane's Algorithm & Greedy",
    subtitle: "Track current_sum, max_sum, extend vs reset decisions, and best bounds.",
    defaultComplexity: { time: "O(n)", space: "O(1)" },
  },
  "dp-1d": {
    id: "dp-1d",
    title: "1D Dynamic Programming",
    subtitle: "Build optimal substructure array dp[i] from prior states.",
    defaultComplexity: { time: "O(n)", space: "O(n)" },
  },
  "dp-2d": {
    id: "dp-2d",
    title: "2D Dynamic Programming Table",
    subtitle: "Fill LCS 2D table row-by-row with cell dependency highlights.",
    defaultComplexity: { time: "O(m * n)", space: "O(m * n)" },
  },
  "trie-bit-shortest-path": {
    id: "trie-bit-shortest-path",
    title: "Trie & Dijkstra Shortest Path",
    subtitle: "Prefix-tree insertion and greedy shortest-path edge relaxation.",
    defaultComplexity: { time: "O((V+E) log V)", space: "O(V)" },
  },
};
