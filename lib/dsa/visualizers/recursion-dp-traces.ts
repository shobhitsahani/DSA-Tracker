import { buildTrace, clampArray, type TraceStep, type VisualizerTrace } from "./types";

export interface BacktrackingState {
  mode: "subsets" | "n-queens" | "recursion-tree";
  currentPath: number[];
  solutions: number[][];
  boardSize?: number;
  queens?: number[];
  callTree?: Array<{ id: string; label: string; depth: number; result?: string }>;
  activeCallId?: string | null;
}

export function generateBacktrackingTrace(
  mode: "subsets" | "n-queens" | "recursion-tree" = "subsets",
  rawInput: number[] | number = [1, 2, 3],
): VisualizerTrace<BacktrackingState> {
  const steps: Array<Omit<TraceStep<BacktrackingState>, "index">> = [];

  if (mode === "recursion-tree") {
    const n = Math.max(1, Math.min(5, typeof rawInput === "number" ? Math.trunc(rawInput) : 4));
    const callTree: Array<{ id: string; label: string; depth: number; result?: string }> = [];

    const fib = (k: number, depth: number, id: string): number => {
      callTree.push({ id, label: `fib(${k})`, depth });
      steps.push({
        operation: "CALL",
        caption: `Call fib(${k}) at depth ${depth}.`,
        state: {
          mode,
          currentPath: [],
          solutions: [],
          callTree: callTree.map((c) => ({ ...c })),
          activeCallId: id,
        },
        variables: [
          { name: "call", value: `fib(${k})`, changed: true },
          { name: "depth", value: String(depth), changed: true },
        ],
      });

      if (k <= 1) {
        const entry = callTree.find((c) => c.id === id);
        if (entry) entry.result = String(k);
        steps.push({
          operation: "BASE_CASE",
          caption: `Base case fib(${k}) returns ${k}.`,
          state: {
            mode,
            currentPath: [],
            solutions: [],
            callTree: callTree.map((c) => ({ ...c })),
            activeCallId: id,
          },
          variables: [{ name: "return", value: String(k), changed: true }],
        });
        return k;
      }

      const left = fib(k - 1, depth + 1, `${id}L`);
      const right = fib(k - 2, depth + 1, `${id}R`);
      const res = left + right;
      const entry = callTree.find((c) => c.id === id);
      if (entry) entry.result = String(res);

      steps.push({
        operation: "RETURN",
        caption: `fib(${k}) = ${left} + ${right} = ${res}.`,
        state: {
          mode,
          currentPath: [],
          solutions: [],
          callTree: callTree.map((c) => ({ ...c })),
          activeCallId: id,
        },
        variables: [{ name: `fib(${k})`, value: String(res), changed: true }],
      });
      return res;
    };

    fib(n, 0, "root");
    return buildTrace("backtracking-tree", `Recursion Tree (fib(${n}))`, { time: "O(2^n)", space: "O(n)" }, steps);
  }

  if (mode === "n-queens") {
    const n = Math.max(4, Math.min(5, typeof rawInput === "number" ? Math.trunc(rawInput) : 4));
    const queens: number[] = [];
    const solutions: number[][] = [];

    const isSafe = (row: number, col: number) => {
      for (let r = 0; r < row; r++) {
        const c = queens[r]!;
        if (c === col || Math.abs(c - col) === row - r) return false;
      }
      return true;
    };

    steps.push({
      operation: "INIT",
      caption: `Solve ${n}-Queens using row-by-row backtracking.`,
      state: { mode, currentPath: [], solutions: [], boardSize: n, queens: [] },
      variables: [{ name: "N", value: String(n) }],
    });

    const solve = (row: number) => {
      if (solutions.length >= 2) return;
      if (row === n) {
        solutions.push([...queens]);
        steps.push({
          operation: "SOLUTION",
          caption: `Found valid ${n}-Queens placement: [${queens.join(", ")}]!`,
          state: {
            mode,
            currentPath: [...queens],
            solutions: solutions.map((s) => [...s]),
            boardSize: n,
            queens: [...queens],
          },
          variables: [
            { name: "solutions", value: String(solutions.length), changed: true },
            { name: "queens", value: `[${queens.join(", ")}]`, changed: true },
          ],
        });
        return;
      }

      for (let col = 0; col < n; col++) {
        if (!isSafe(row, col)) continue;
        queens.push(col);
        steps.push({
          operation: "PLACE",
          caption: `Place queen at row ${row}, col ${col}.`,
          state: {
            mode,
            currentPath: [...queens],
            solutions: solutions.map((s) => [...s]),
            boardSize: n,
            queens: [...queens],
          },
          variables: [
            { name: "row", value: String(row), changed: true },
            { name: "col", value: String(col), changed: true },
          ],
        });
        solve(row + 1);
        queens.pop();
      }
    };

    solve(0);
    return buildTrace("backtracking-tree", `${n}-Queens Backtracking`, { time: "O(N!)", space: "O(N)" }, steps);
  }

  const nums = Array.isArray(rawInput) ? clampArray(rawInput, 4) : [1, 2, 3];
  const path: number[] = [];
  const solutions: number[][] = [];

  steps.push({
    operation: "INIT",
    caption: `Generate all subsets of [${nums.join(", ")}] via include/exclude backtracking.`,
    state: { mode: "subsets", currentPath: [], solutions: [] },
    variables: [{ name: "input", value: `[${nums.join(", ")}]` }],
  });

  const dfs = (idx: number) => {
    if (idx === nums.length) {
      solutions.push([...path]);
      steps.push({
        operation: "COLLECT",
        caption: `Leaf reached: collect subset [${path.join(", ")}].`,
        state: {
          mode: "subsets",
          currentPath: [...path],
          solutions: solutions.map((s) => [...s]),
        },
        variables: [
          { name: "path", value: `[${path.join(", ")}]`, changed: true },
          { name: "subsets", value: String(solutions.length), changed: true },
        ],
      });
      return;
    }

    path.push(nums[idx]!);
    steps.push({
      operation: "CHOOSE",
      caption: `Include ${nums[idx]} -> path = [${path.join(", ")}].`,
      state: {
        mode: "subsets",
        currentPath: [...path],
        solutions: solutions.map((s) => [...s]),
      },
      variables: [{ name: "path", value: `[${path.join(", ")}]`, changed: true }],
    });
    dfs(idx + 1);

    path.pop();
    steps.push({
      operation: "BACKTRACK",
      caption: `Exclude ${nums[idx]} -> backtrack path = [${path.join(", ")}].`,
      state: {
        mode: "subsets",
        currentPath: [...path],
        solutions: solutions.map((s) => [...s]),
      },
      variables: [{ name: "path", value: `[${path.join(", ")}]`, changed: true }],
    });
    dfs(idx + 1);
  };

  dfs(0);
  return buildTrace("backtracking-tree", "Backtracking (Subsets)", { time: "O(n * 2^n)", space: "O(n)" }, steps);
}

export interface Dp1dState {
  nums: number[];
  dp: number[];
  activeIdx: number | null;
  deps: number[];
}

export function generateDp1dTrace(rawNums: number[]): VisualizerTrace<Dp1dState> {
  const nums = clampArray(rawNums, 12);
  const steps: Array<Omit<TraceStep<Dp1dState>, "index">> = [];

  if (nums.length === 0) {
    steps.push({
      operation: "DONE",
      caption: "Empty input: dp = [].",
      state: { nums: [], dp: [], activeIdx: null, deps: [] },
      variables: [{ name: "maxLoot", value: "0" }],
    });
    return buildTrace("dp-1d", "1D Dynamic Programming (House Robber)", { time: "O(n)", space: "O(n)" }, steps);
  }

  const dp = new Array<number>(nums.length).fill(0);
  dp[0] = nums[0]!;
  steps.push({
    operation: "BASE_CASE",
    caption: `dp[0] = nums[0] = ${dp[0]}.`,
    state: { nums, dp: [...dp], activeIdx: 0, deps: [] },
    variables: [{ name: "dp[0]", value: String(dp[0]), changed: true }],
  });

  if (nums.length > 1) {
    dp[1] = Math.max(nums[0]!, nums[1]!);
    steps.push({
      operation: "BASE_CASE",
      caption: `dp[1] = max(${nums[0]}, ${nums[1]}) = ${dp[1]}.`,
      state: { nums, dp: [...dp], activeIdx: 1, deps: [0] },
      variables: [{ name: "dp[1]", value: String(dp[1]), changed: true }],
    });
  }

  for (let i = 2; i < nums.length; i++) {
    const skip = dp[i - 1]!;
    const take = dp[i - 2]! + nums[i]!;
    dp[i] = Math.max(skip, take);
    steps.push({
      operation: take >= skip ? "TAKE" : "SKIP",
      caption: `dp[${i}] = max(skip=${skip}, take=${dp[i - 2]}+${nums[i]}=${take}) = ${dp[i]}.`,
      state: { nums, dp: [...dp], activeIdx: i, deps: [i - 1, i - 2] },
      variables: [
        { name: "i", value: String(i), changed: true },
        { name: "skip", value: String(skip) },
        { name: "take", value: String(take) },
        { name: `dp[${i}]`, value: String(dp[i]), changed: true },
      ],
    });
  }

  steps.push({
    operation: "DONE",
    caption: `Optimal 1D DP result: dp[${nums.length - 1}] = ${dp[nums.length - 1]}.`,
    state: { nums, dp: [...dp], activeIdx: nums.length - 1, deps: [] },
    variables: [{ name: "answer", value: String(dp[nums.length - 1]) }],
  });

  return buildTrace("dp-1d", "1D Dynamic Programming (House Robber)", { time: "O(n)", space: "O(n)" }, steps);
}

export interface Dp2dState {
  text1: string;
  text2: string;
  table: number[][];
  activeCell: [number, number] | null;
  deps: Array<[number, number]>;
}

export function generateDp2dTrace(rawText1: string, rawText2: string): VisualizerTrace<Dp2dState> {
  const text1 = rawText1.slice(0, 7) || "abc";
  const text2 = rawText2.slice(0, 7) || "ac";
  const m = text1.length;
  const n = text2.length;
  const table = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  const steps: Array<Omit<TraceStep<Dp2dState>, "index">> = [];

  steps.push({
    operation: "INIT",
    caption: `Initialize (${m + 1}x${n + 1}) LCS DP table with 0s.`,
    state: {
      text1,
      text2,
      table: table.map((r) => [...r]),
      activeCell: null,
      deps: [],
    },
    variables: [
      { name: "text1", value: text1 },
      { name: "text2", value: text2 },
    ],
  });

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const c1 = text1[i - 1]!;
      const c2 = text2[j - 1]!;
      if (c1 === c2) {
        table[i]![j] = table[i - 1]![j - 1]! + 1;
        steps.push({
          operation: "MATCH",
          caption: `'${c1}' == '${c2}': dp[${i}][${j}] = 1 + dp[${i - 1}][${j - 1}] = ${table[i]![j]}.`,
          state: {
            text1,
            text2,
            table: table.map((r) => [...r]),
            activeCell: [i, j],
            deps: [[i - 1, j - 1]],
          },
          variables: [
            { name: "cell", value: `(${i},${j})`, changed: true },
            { name: "value", value: String(table[i]![j]), changed: true },
          ],
        });
      } else {
        table[i]![j] = Math.max(table[i - 1]![j]!, table[i]![j - 1]!);
        steps.push({
          operation: "MAX_NEIGHBOR",
          caption: `'${c1}' != '${c2}': dp[${i}][${j}] = max(${table[i - 1]![j]}, ${table[i]![j - 1]}) = ${table[i]![j]}.`,
          state: {
            text1,
            text2,
            table: table.map((r) => [...r]),
            activeCell: [i, j],
            deps: [
              [i - 1, j],
              [i, j - 1],
            ],
          },
          variables: [
            { name: "cell", value: `(${i},${j})`, changed: true },
            { name: "value", value: String(table[i]![j]), changed: true },
          ],
        });
      }
    }
  }

  steps.push({
    operation: "DONE",
    caption: `LCS length = dp[${m}][${n}] = ${table[m]![n]}.`,
    state: {
      text1,
      text2,
      table: table.map((r) => [...r]),
      activeCell: [m, n],
      deps: [],
    },
    variables: [{ name: "lcsLength", value: String(table[m]![n]) }],
  });

  return buildTrace("dp-2d", "2D Dynamic Programming (LCS Table)", { time: "O(m * n)", space: "O(m * n)" }, steps);
}

export interface TrieDijkstraState {
  mode: "trie" | "dijkstra";
  words?: string[];
  insertedPrefixes?: string[];
  distances?: Record<string, number>;
  settled?: string[];
  activeNode?: string | null;
}

export function generateTrieBitShortestPathTrace(
  mode: "trie" | "dijkstra" = "dijkstra",
  words: string[] = ["cat", "car", "dog"],
): VisualizerTrace<TrieDijkstraState> {
  const steps: Array<Omit<TraceStep<TrieDijkstraState>, "index">> = [];

  if (mode === "trie") {
    const clean = words.slice(0, 5).map((w) => w.trim().toLowerCase()).filter(Boolean);
    const prefixes: string[] = [];
    steps.push({
      operation: "INIT",
      caption: "Initialize empty Trie root.",
      state: { mode, words: clean, insertedPrefixes: [], activeNode: null },
      variables: [{ name: "wordCount", value: String(clean.length) }],
    });
    for (const w of clean) {
      let acc = "";
      for (const ch of w) {
        acc += ch;
        if (!prefixes.includes(acc)) prefixes.push(acc);
      }
      steps.push({
        operation: "INSERT_WORD",
        caption: `Insert "${w}" into Trie (${prefixes.length} unique prefix nodes).`,
        state: { mode, words: clean, insertedPrefixes: [...prefixes], activeNode: w },
        variables: [
          { name: "word", value: w, changed: true },
          { name: "nodes", value: String(prefixes.length), changed: true },
        ],
      });
    }
    return buildTrace("trie-bit-shortest-path", "Trie Prefix Tree", { time: "O(L)", space: "O(sum L)" }, steps);
  }

  const graph: Record<string, Array<[string, number]>> = {
    A: [
      ["B", 2],
      ["C", 5],
    ],
    B: [
      ["C", 1],
      ["D", 4],
    ],
    C: [["D", 2]],
    D: [],
  };
  const dist: Record<string, number> = { A: 0, B: Infinity, C: Infinity, D: Infinity };
  const settled: string[] = [];

  steps.push({
    operation: "INIT",
    caption: "Dijkstra from A: dist[A] = 0, others = Infinity.",
    state: { mode, distances: { ...dist }, settled: [], activeNode: "A" },
    variables: [{ name: "dist[A]", value: "0" }],
  });

  const unvisited = new Set(Object.keys(graph));
  while (unvisited.size > 0) {
    let best: string | null = null;
    for (const u of unvisited) {
      if (best === null || dist[u]! < dist[best]!) best = u;
    }
    if (!best || dist[best] === Infinity) break;
    unvisited.delete(best);
    settled.push(best);

    for (const [v, w] of graph[best]!) {
      if (dist[best]! + w < dist[v]!) {
        dist[v] = dist[best]! + w;
      }
    }

    steps.push({
      operation: "RELAX",
      caption: `Settle ${best} (dist=${dist[best]}), relax outgoing edges.`,
      state: { mode, distances: { ...dist }, settled: [...settled], activeNode: best },
      variables: Object.entries(dist).map(([k, v]) => ({
        name: `dist[${k}]`,
        value: v === Infinity ? "inf" : String(v),
        changed: k === best,
      })),
    });
  }

  return buildTrace("trie-bit-shortest-path", "Dijkstra Shortest Path", { time: "O((V+E) log V)", space: "O(V)" }, steps);
}

export interface ComplexityCurvesState {
  n: number;
  curves: Array<{ label: string; ops: number }>;
}

export function generateComplexityCurvesTrace(rawN = 16): VisualizerTrace<ComplexityCurvesState> {
  const maxN = Math.max(4, Math.min(64, Math.trunc(rawN)));
  const checkpoints = [2, 4, 8, Math.min(16, maxN), maxN].filter((v, i, a) => v <= maxN && a.indexOf(v) === i);
  const steps: Array<Omit<TraceStep<ComplexityCurvesState>, "index">> = checkpoints.map((n) => {
    const curves = [
      { label: "O(1)", ops: 1 },
      { label: "O(log n)", ops: Math.max(1, Math.round(Math.log2(n))) },
      { label: "O(n)", ops: n },
      { label: "O(n log n)", ops: Math.round(n * Math.log2(n)) },
      { label: "O(n^2)", ops: n * n },
    ];
    return {
      operation: "SAMPLE",
      caption: `At n = ${n}: O(log n) = ${curves[1]!.ops}, O(n) = ${n}, O(n^2) = ${n * n}.`,
      state: { n, curves },
      variables: curves.map((c) => ({ name: c.label, value: String(c.ops), changed: true })),
    };
  });

  return buildTrace("complexity-curves", "Big-O Growth Curves", { time: "O(1)..O(n^2)", space: "O(1)" }, steps);
}
