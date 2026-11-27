import { buildTrace, type TraceStep, type VisualizerTrace } from "./types";

export interface GraphNodeView {
  id: string;
  x: number;
  y: number;
}

export interface GraphTraversalState {
  mode: "bfs" | "dfs" | "grid-bfs";
  nodes: GraphNodeView[];
  edges: Array<[string, string]>;
  visited: string[];
  frontier: string[];
  activeNode: string | null;
  grid?: number[][];
  gridVisited?: string[];
  gridActive?: [number, number] | null;
}

const DEFAULT_NODES: GraphNodeView[] = [
  { id: "A", x: 50, y: 14 },
  { id: "B", x: 24, y: 42 },
  { id: "C", x: 76, y: 42 },
  { id: "D", x: 14, y: 78 },
  { id: "E", x: 42, y: 78 },
  { id: "F", x: 82, y: 78 },
];

const DEFAULT_EDGES: Array<[string, string]> = [
  ["A", "B"],
  ["A", "C"],
  ["B", "D"],
  ["B", "E"],
  ["C", "F"],
  ["E", "F"],
];

export function generateGraphTraversalTrace(
  mode: "bfs" | "dfs" | "grid-bfs" = "bfs",
  startNode = "A",
): VisualizerTrace<GraphTraversalState> {
  const steps: Array<Omit<TraceStep<GraphTraversalState>, "index">> = [];

  if (mode === "grid-bfs") {
    const grid = [
      [1, 1, 0, 1],
      [0, 1, 1, 1],
      [0, 0, 1, 0],
      [1, 1, 1, 1],
    ];
    const rows = grid.length;
    const cols = grid[0]!.length;
    const visited = new Set<string>(["0,0"]);
    const queue: Array<[number, number]> = [[0, 0]];

    steps.push({
      operation: "INIT",
      caption: "Grid BFS from (0,0) across passable cells (1). 0 = wall.",
      state: {
        mode,
        nodes: [],
        edges: [],
        visited: [],
        frontier: ["0,0"],
        activeNode: null,
        grid,
        gridVisited: ["0,0"],
        gridActive: [0, 0],
      },
      variables: [
        { name: "queue", value: "[(0,0)]" },
        { name: "visited", value: "1" },
      ],
    });

    const dirs: Array<[number, number]> = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];

    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        const key = `${nr},${nc}`;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr]![nc] === 1 && !visited.has(key)) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }

      steps.push({
        operation: "EXPAND",
        caption: `Visit cell (${r},${c}); queue size = ${queue.length}.`,
        state: {
          mode,
          nodes: [],
          edges: [],
          visited: [],
          frontier: queue.map(([qr, qc]) => `${qr},${qc}`),
          activeNode: null,
          grid,
          gridVisited: Array.from(visited),
          gridActive: [r, c],
        },
        variables: [
          { name: "cell", value: `(${r},${c})`, changed: true },
          { name: "visited", value: String(visited.size), changed: true },
          { name: "queueLen", value: String(queue.length), changed: true },
        ],
      });
    }

    steps.push({
      operation: "DONE",
      caption: `Grid BFS finished: reached ${visited.size} cells.`,
      state: {
        mode,
        nodes: [],
        edges: [],
        visited: [],
        frontier: [],
        activeNode: null,
        grid,
        gridVisited: Array.from(visited),
        gridActive: null,
      },
      variables: [{ name: "reached", value: String(visited.size) }],
    });

    return buildTrace("graph-traversal", "Grid BFS Traversal", { time: "O(R * C)", space: "O(R * C)" }, steps);
  }

  const adj = new Map<string, string[]>();
  for (const n of DEFAULT_NODES) adj.set(n.id, []);
  for (const [u, v] of DEFAULT_EDGES) {
    adj.get(u)?.push(v);
    adj.get(v)?.push(u);
  }

  const start = adj.has(startNode) ? startNode : "A";
  const visited: string[] = [];
  const seen = new Set<string>();

  if (mode === "bfs") {
    const queue: string[] = [start];
    seen.add(start);
    steps.push({
      operation: "INIT",
      caption: `Initialize BFS queue with [${start}].`,
      state: {
        mode,
        nodes: DEFAULT_NODES,
        edges: DEFAULT_EDGES,
        visited: [],
        frontier: [...queue],
        activeNode: start,
      },
      variables: [{ name: "queue", value: `[${queue.join(", ")}]` }],
    });

    while (queue.length > 0) {
      const cur = queue.shift()!;
      visited.push(cur);
      for (const nb of adj.get(cur) ?? []) {
        if (!seen.has(nb)) {
          seen.add(nb);
          queue.push(nb);
        }
      }
      steps.push({
        operation: "VISIT",
        caption: `Dequeue ${cur}, enqueue unvisited neighbors. Queue: [${queue.join(", ")}].`,
        state: {
          mode,
          nodes: DEFAULT_NODES,
          edges: DEFAULT_EDGES,
          visited: [...visited],
          frontier: [...queue],
          activeNode: cur,
        },
        variables: [
          { name: "current", value: cur, changed: true },
          { name: "visited", value: visited.join(" -> "), changed: true },
          { name: "queue", value: `[${queue.join(", ")}]`, changed: true },
        ],
      });
    }
  } else {
    const stack: string[] = [start];
    steps.push({
      operation: "INIT",
      caption: `Initialize DFS stack with [${start}].`,
      state: {
        mode,
        nodes: DEFAULT_NODES,
        edges: DEFAULT_EDGES,
        visited: [],
        frontier: [...stack],
        activeNode: start,
      },
      variables: [{ name: "stack", value: `[${stack.join(", ")}]` }],
    });

    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (seen.has(cur)) continue;
      seen.add(cur);
      visited.push(cur);
      const neighbors = [...(adj.get(cur) ?? [])].reverse();
      for (const nb of neighbors) {
        if (!seen.has(nb)) stack.push(nb);
      }
      steps.push({
        operation: "VISIT",
        caption: `Pop & visit ${cur}. Stack: [${stack.join(", ")}].`,
        state: {
          mode,
          nodes: DEFAULT_NODES,
          edges: DEFAULT_EDGES,
          visited: [...visited],
          frontier: [...stack],
          activeNode: cur,
        },
        variables: [
          { name: "current", value: cur, changed: true },
          { name: "visited", value: visited.join(" -> "), changed: true },
          { name: "stack", value: `[${stack.join(", ")}]`, changed: true },
        ],
      });
    }
  }

  steps.push({
    operation: "DONE",
    caption: `${mode.toUpperCase()} order: ${visited.join(" -> ")}.`,
    state: {
      mode,
      nodes: DEFAULT_NODES,
      edges: DEFAULT_EDGES,
      visited: [...visited],
      frontier: [],
      activeNode: null,
    },
    variables: [{ name: "order", value: visited.join(" -> ") }],
  });

  return buildTrace(
    "graph-traversal",
    `Graph ${mode.toUpperCase()} Traversal`,
    { time: "O(V + E)", space: "O(V)" },
    steps,
  );
}

export interface UnionFindTopoState {
  mode: "union-find" | "topo-sort";
  nodes: string[];
  parent?: number[];
  indegree?: number[];
  order?: string[];
  activePair?: [number, number] | null;
}

export function generateUnionFindTopoTrace(
  mode: "union-find" | "topo-sort" = "union-find",
): VisualizerTrace<UnionFindTopoState> {
  const steps: Array<Omit<TraceStep<UnionFindTopoState>, "index">> = [];

  if (mode === "topo-sort") {
    const nodes = ["0", "1", "2", "3", "4"];
    const edges: Array<[number, number]> = [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
      [3, 4],
    ];
    const indegree = [0, 0, 0, 0, 0];
    const adj: number[][] = nodes.map(() => []);
    for (const [u, v] of edges) {
      adj[u]!.push(v);
      indegree[v]!++;
    }

    const q: number[] = [];
    indegree.forEach((d, idx) => {
      if (d === 0) q.push(idx);
    });
    const order: string[] = [];

    steps.push({
      operation: "INIT",
      caption: `Kahn's Topological Sort: initial 0-indegree queue = [${q.join(", ")}].`,
      state: { mode, nodes, indegree: [...indegree], order: [] },
      variables: [{ name: "queue", value: `[${q.join(", ")}]` }],
    });

    while (q.length > 0) {
      const u = q.shift()!;
      order.push(String(u));
      for (const v of adj[u]!) {
        indegree[v]!--;
        if (indegree[v] === 0) q.push(v);
      }
      steps.push({
        operation: "POP_NODE",
        caption: `Emit node ${u}; decrement neighbor indegrees. Order: [${order.join(", ")}].`,
        state: { mode, nodes, indegree: [...indegree], order: [...order] },
        variables: [
          { name: "emitted", value: String(u), changed: true },
          { name: "order", value: `[${order.join(", ")}]`, changed: true },
        ],
      });
    }

    return buildTrace("union-find-topo", "Topological Sort (Kahn's BFS)", { time: "O(V + E)", space: "O(V)" }, steps);
  }

  const nodes = ["0", "1", "2", "3", "4", "5"];
  const parent = [0, 1, 2, 3, 4, 5];
  const ops: Array<[number, number]> = [
    [0, 1],
    [1, 2],
    [3, 4],
    [4, 5],
    [2, 5],
  ];

  const find = (x: number): number => {
    if (parent[x] !== x) parent[x] = find(parent[x]!);
    return parent[x]!;
  };

  steps.push({
    operation: "INIT",
    caption: "Initialize 6 disjoint sets: parent[i] = i.",
    state: { mode, nodes, parent: [...parent], activePair: null },
    variables: [{ name: "components", value: "6" }],
  });

  let components = 6;
  for (const [u, v] of ops) {
    const ru = find(u);
    const rv = find(v);
    if (ru !== rv) {
      parent[rv] = ru;
      components--;
    }
    steps.push({
      operation: "UNION",
      caption: `Union(${u}, ${v}): roots ${ru} & ${rv} merged -> ${components} components.`,
      state: { mode, nodes, parent: [...parent], activePair: [u, v] },
      variables: [
        { name: "edge", value: `(${u}, ${v})`, changed: true },
        { name: "components", value: String(components), changed: true },
      ],
    });
  }

  return buildTrace("union-find-topo", "Union-Find (Disjoint Set)", { time: "O(alpha(n))", space: "O(n)" }, steps);
}
